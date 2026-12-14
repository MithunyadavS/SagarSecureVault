const Document = require('../models/Document');
const Share = require('../models/Share');
const AuditLog = require('../models/AuditLog');
const ApiError = require('../utils/ApiError');
const {
  detectAndValidateFile,
  uploadPrivateBuffer,
  getSignedPrivateDownloadUrl,
  deletePrivateAsset,
} = require('../services/storageService');

const getClientIp = (req) =>
  req.ip || req.headers['x-forwarded-for']?.split(',')[0]?.trim() || '127.0.0.1';

const uploadDocument = async (req, res, next) => {
  try {
    if (!req.file) {
      return next(new ApiError(400, 'Please attach a document file'));
    }

    const { detectedMime, resourceType } = await detectAndValidateFile(req.file);

    const uploaded = await uploadPrivateBuffer(req.file.buffer, {
      ownerId: req.user._id.toString(),
      originalName: req.file.originalname,
      resourceType,
      contentType: detectedMime,
    });

    const doc = await Document.create({
      owner: req.user._id,
      originalName: req.file.originalname,
      storageKey: uploaded.storageKey,
      mimeType: detectedMime,
      size: req.file.size,
    });

    await AuditLog.create({
      user: req.user._id,
      document: doc._id,
      action: 'DOCUMENT_UPLOADED',
      ipAddress: getClientIp(req),
    });

    res.status(201).json({
      success: true,
      message: 'Document uploaded successfully',
      data: {
        id: doc._id,
        name: doc.originalName,
        mimeType: doc.mimeType,
        size: doc.size,
        createdAt: doc.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
};

const listDocuments = async (req, res, next) => {
  try {
    const { search, type } = req.query;
    const filter = { owner: req.user._id };

    if (search && String(search).trim()) {
      filter.originalName = { $regex: String(search).trim(), $options: 'i' };
    }

    if (type && String(type).trim() && type !== 'all') {
      const normalized = String(type).toLowerCase();
      if (normalized === 'pdf') filter.mimeType = 'application/pdf';
      else if (normalized === 'image') filter.mimeType = { $regex: '^image/', $options: 'i' };
      else if (normalized === 'text') filter.mimeType = 'text/plain';
      else filter.mimeType = { $regex: normalized, $options: 'i' };
    }

    const docs = await Document.find(filter)
      .select('-storageKey')
      .sort({ createdAt: -1 });

    const totalStorageBytes = docs.reduce((sum, item) => sum + item.size, 0);

    res.status(200).json({
      success: true,
      message: 'Documents fetched successfully',
      data: {
        totalDocuments: docs.length,
        totalStorageBytes,
        documents: docs.map((d) => ({
          id: d._id,
          name: d.originalName,
          mimeType: d.mimeType,
          size: d.size,
          createdAt: d.createdAt,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
};

const getDocumentById = async (req, res, next) => {
  try {
    const doc = await Document.findById(req.params.id).select('-storageKey');
    if (!doc) {
      return next(new ApiError(404, 'Document not found'));
    }

    if (doc.owner.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return next(new ApiError(403, 'Permission denied'));
    }

    res.status(200).json({
      success: true,
      message: 'Document details fetched',
      data: {
        id: doc._id,
        owner: doc.owner,
        name: doc.originalName,
        mimeType: doc.mimeType,
        size: doc.size,
        createdAt: doc.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
};

const downloadDocument = async (req, res, next) => {
  try {
    const doc = await Document.findById(req.params.id);
    if (!doc) {
      return next(new ApiError(404, 'Document not found'));
    }

    if (doc.owner.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return next(new ApiError(403, 'Permission denied'));
    }

    const signedUrl = await getSignedPrivateDownloadUrl(doc.storageKey, 60, doc.originalName);

    await AuditLog.create({
      user: req.user._id,
      document: doc._id,
      action: 'DOCUMENT_DOWNLOADED',
      ipAddress: getClientIp(req),
    });

    res.status(200).json({
      success: true,
      message: 'Download URL generated',
      data: {
        id: doc._id,
        name: doc.originalName,
        mimeType: doc.mimeType,
        downloadUrl: signedUrl,
        expiresInSeconds: 60,
      },
    });
  } catch (err) {
    next(err);
  }
};

const deleteDocument = async (req, res, next) => {
  try {
    const doc = await Document.findById(req.params.id);
    if (!doc) {
      return next(new ApiError(404, 'Document not found'));
    }

    if (doc.owner.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return next(new ApiError(403, 'Permission denied'));
    }

    await deletePrivateAsset(doc.storageKey);
    await Share.deleteMany({ document: doc._id });
    await Document.deleteOne({ _id: doc._id });

    await AuditLog.create({
      user: req.user._id,
      document: doc._id,
      action: 'DOCUMENT_DELETED',
      ipAddress: getClientIp(req),
    });

    res.status(200).json({
      success: true,
      message: 'Document deleted successfully',
      data: { id: doc._id },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  uploadDocument,
  listDocuments,
  getDocumentById,
  downloadDocument,
  deleteDocument,
};