const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const Share = require('../models/Share');
const Document = require('../models/Document');
const AuditLog = require('../models/AuditLog');
const ApiError = require('../utils/ApiError');
const { getSignedPrivateDownloadUrl } = require('../services/storageService');

const getClientIp = (req) =>
  req.ip || req.headers['x-forwarded-for']?.split(',')[0]?.trim() || '127.0.0.1';

const hashToken = (rawToken) =>
  crypto.createHash('sha256').update(String(rawToken)).digest('hex');

const validateShareState = (share) => {
  if (!share) {
    throw new ApiError(404, 'Share link not found');
  }
  if (share.isRevoked) {
    throw new ApiError(410, 'This share link has been revoked');
  }
  if (new Date(share.expiresAt).getTime() <= Date.now()) {
    throw new ApiError(410, 'This share link has expired');
  }
  if (share.maxDownloads !== null && share.downloadCount >= share.maxDownloads) {
    throw new ApiError(429, 'Download limit reached for this share link');
  }
  if (!share.document) {
    throw new ApiError(404, 'Associated document no longer exists');
  }
};

const createShare = async (req, res, next) => {
  try {
    const { documentId, expiresInHours, expiresAt, maxDownloads, password } = req.body;

    if (!documentId) {
      return next(new ApiError(400, 'documentId is required'));
    }

    const doc = await Document.findById(documentId);
    if (!doc) {
      return next(new ApiError(404, 'Document not found'));
    }
    if (doc.owner.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return next(new ApiError(403, 'Permission denied'));
    }

    let resolvedExpiry;
    if (expiresAt) {
      resolvedExpiry = new Date(expiresAt);
    } else {
      const hours = Number(expiresInHours ?? 24);
      if (Number.isNaN(hours) || hours <= 0 || hours > 24 * 30) {
        return next(new ApiError(400, 'expiresInHours must be between 1 and 720'));
      }
      resolvedExpiry = new Date(Date.now() + hours * 60 * 60 * 1000);
    }

    if (Number.isNaN(resolvedExpiry.getTime()) || resolvedExpiry.getTime() <= Date.now()) {
      return next(new ApiError(400, 'Expiration date must be in the future'));
    }

    let parsedMaxDownloads = null;
    if (maxDownloads !== undefined && maxDownloads !== null && maxDownloads !== '') {
      parsedMaxDownloads = Number(maxDownloads);
      if (!Number.isInteger(parsedMaxDownloads) || parsedMaxDownloads < 1) {
        return next(new ApiError(400, 'maxDownloads must be a positive integer'));
      }
    }

    let passwordHash = null;
    if (password && String(password).trim().length > 0) {
      if (String(password).length < 4) {
        return next(new ApiError(400, 'Share password must be at least 4 characters'));
      }
      passwordHash = await bcrypt.hash(String(password), 10);
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(rawToken);

    const share = await Share.create({
      document: doc._id,
      owner: req.user._id,
      tokenHash,
      passwordHash,
      expiresAt: resolvedExpiry,
      maxDownloads: parsedMaxDownloads,
      downloadCount: 0,
      isRevoked: false,
    });

    await AuditLog.create({
      user: req.user._id,
      document: doc._id,
      share: share._id,
      action: 'SHARE_CREATED',
      ipAddress: getClientIp(req),
    });

    const clientBase = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');
    const shareUrl = `${clientBase}/share/${rawToken}`;

    res.status(201).json({
      success: true,
      message: 'Share link created successfully',
      data: {
        id: share._id,
        documentId: doc._id,
        documentName: doc.originalName,
        shareUrl,
        token: rawToken,
        expiresAt: share.expiresAt,
        maxDownloads: share.maxDownloads,
        downloadCount: share.downloadCount,
        isRevoked: share.isRevoked,
        passwordProtected: Boolean(passwordHash),
        createdAt: share.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
};

const listShares = async (req, res, next) => {
  try {
    const shares = await Share.find({ owner: req.user._id })
      .select('+passwordHash')
      .populate('document', 'originalName mimeType size')
      .sort({ createdAt: -1 });

    const now = Date.now();

    res.status(200).json({
      success: true,
      message: 'Share links fetched successfully',
      data: shares.map((s) => {
        const isExpired = new Date(s.expiresAt).getTime() <= now;
        const limitReached = s.maxDownloads !== null && s.downloadCount >= s.maxDownloads;
        return {
          id: s._id,
          document: s.document
            ? {
                id: s.document._id,
                name: s.document.originalName,
                mimeType: s.document.mimeType,
                size: s.document.size,
              }
            : null,
          expiresAt: s.expiresAt,
          maxDownloads: s.maxDownloads,
          downloadCount: s.downloadCount,
          isRevoked: s.isRevoked,
          isExpired,
          isActive: !s.isRevoked && !isExpired && !limitReached,
          passwordProtected: Boolean(s.passwordHash),
          createdAt: s.createdAt,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
};

const getShareById = async (req, res, next) => {
  try {
    const share = await Share.findById(req.params.id)
      .select('+passwordHash')
      .populate('document', 'originalName mimeType size');

    if (!share) {
      return next(new ApiError(404, 'Share link not found'));
    }
    if (share.owner.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return next(new ApiError(403, 'Permission denied'));
    }

    res.status(200).json({
      success: true,
      message: 'Share link details fetched',
      data: {
        id: share._id,
        document: share.document
          ? {
              id: share.document._id,
              name: share.document.originalName,
              mimeType: share.document.mimeType,
              size: share.document.size,
            }
          : null,
        expiresAt: share.expiresAt,
        maxDownloads: share.maxDownloads,
        downloadCount: share.downloadCount,
        isRevoked: share.isRevoked,
        passwordProtected: Boolean(share.passwordHash),
        createdAt: share.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
};

const revokeShare = async (req, res, next) => {
  try {
    const share = await Share.findById(req.params.id);
    if (!share) {
      return next(new ApiError(404, 'Share link not found'));
    }
    if (share.owner.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return next(new ApiError(403, 'Permission denied'));
    }

    share.isRevoked = true;
    await share.save();

    await AuditLog.create({
      user: req.user._id,
      document: share.document,
      share: share._id,
      action: 'SHARE_REVOKED',
      ipAddress: getClientIp(req),
    });

    res.status(200).json({
      success: true,
      message: 'Share link revoked successfully',
      data: {
        id: share._id,
        isRevoked: share.isRevoked,
      },
    });
  } catch (err) {
    next(err);
  }
};

const getPublicShareInfo = async (req, res, next) => {
  try {
    const tokenHash = hashToken(req.params.token);
    const share = await Share.findOne({ tokenHash })
      .select('+passwordHash')
      .populate('document', 'originalName mimeType size');

    validateShareState(share);

    await AuditLog.create({
      user: null,
      document: share.document._id,
      share: share._id,
      action: 'SHARE_ACCESSED',
      ipAddress: getClientIp(req),
    });

    res.status(200).json({
      success: true,
      message: 'Share link is valid',
      data: {
        documentName: share.document.originalName,
        mimeType: share.document.mimeType,
        size: share.document.size,
        expiresAt: share.expiresAt,
        maxDownloads: share.maxDownloads,
        downloadCount: share.downloadCount,
        passwordRequired: Boolean(share.passwordHash),
      },
    });
  } catch (err) {
    next(err);
  }
};

const verifyPublicSharePassword = async (req, res, next) => {
  try {
    const { password } = req.body;
    const tokenHash = hashToken(req.params.token);
    const share = await Share.findOne({ tokenHash })
      .select('+passwordHash')
      .populate('document', 'originalName mimeType size');

    validateShareState(share);

    if (!share.passwordHash) {
      return res.status(200).json({
        success: true,
        message: 'No password required for this share link',
        data: { verified: true },
      });
    }

    if (!password) {
      return next(new ApiError(400, 'Password is required'));
    }

    const valid = await bcrypt.compare(String(password), share.passwordHash);
    if (!valid) {
      return next(new ApiError(401, 'Invalid share password'));
    }

    res.status(200).json({
      success: true,
      message: 'Password verified',
      data: { verified: true },
    });
  } catch (err) {
    next(err);
  }
};

const downloadPublicShare = async (req, res, next) => {
  try {
    const tokenHash = hashToken(req.params.token);
    const shareMeta = await Share.findOne({ tokenHash }).select('+passwordHash');

    validateShareState(shareMeta);

    if (shareMeta.passwordHash) {
      const providedPassword = req.headers['x-share-password'] || req.query.password;
      if (!providedPassword) {
        return next(new ApiError(401, 'Share password required'));
      }
      const valid = await bcrypt.compare(String(providedPassword), shareMeta.passwordHash);
      if (!valid) {
        return next(new ApiError(401, 'Invalid share password'));
      }
    }

    const now = new Date();
    const atomicFilter = {
      _id: shareMeta._id,
      isRevoked: false,
      expiresAt: { $gt: now },
      $or: [
        { maxDownloads: null },
        { $expr: { $lt: ['$downloadCount', '$maxDownloads'] } },
      ],
    };

    const updatedShare = await Share.findOneAndUpdate(
      atomicFilter,
      { $inc: { downloadCount: 1 } },
      { new: true }
    );

    if (!updatedShare) {
      return next(new ApiError(410, 'Share link is no longer available or download limit reached'));
    }

    const doc = await Document.findById(updatedShare.document);
    if (!doc) {
      return next(new ApiError(404, 'Associated document no longer exists'));
    }

    const signedUrl = await getSignedPrivateDownloadUrl(doc.storageKey, 60, doc.originalName);

    await AuditLog.create({
      user: null,
      document: doc._id,
      share: updatedShare._id,
      action: 'SHARE_DOWNLOAD',
      ipAddress: getClientIp(req),
    });

    res.status(200).json({
      success: true,
      message: 'Shared document download URL generated',
      data: {
        name: doc.originalName,
        mimeType: doc.mimeType,
        size: doc.size,
        downloadUrl: signedUrl,
        expiresInSeconds: 60,
        downloadCount: updatedShare.downloadCount,
        maxDownloads: updatedShare.maxDownloads,
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createShare,
  listShares,
  getShareById,
  revokeShare,
  getPublicShareInfo,
  verifyPublicSharePassword,
  downloadPublicShare,
};