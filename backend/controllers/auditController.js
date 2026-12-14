const AuditLog = require('../models/AuditLog');
const Document = require('../models/Document');
const ApiError = require('../utils/ApiError');

const getMyAuditLogs = async (req, res, next) => {
  try {
    const ownedDocs = await Document.find({ owner: req.user._id }).select('_id');
    const ownedDocIds = ownedDocs.map((d) => d._id);

    const filter =
      req.user.role === 'admin'
        ? {}
        : {
            $or: [{ user: req.user._id }, { document: { $in: ownedDocIds } }],
          };

    const logs = await AuditLog.find(filter)
      .populate('user', 'name email')
      .populate('document', 'originalName')
      .sort({ createdAt: -1 })
      .limit(100);

    res.status(200).json({
      success: true,
      message: 'Audit logs fetched successfully',
      data: logs.map((log) => ({
        id: log._id,
        action: log.action,
        ipAddress: log.ipAddress,
        user: log.user ? { id: log.user._id, name: log.user.name, email: log.user.email } : null,
        document: log.document ? { id: log.document._id, name: log.document.originalName } : null,
        share: log.share,
        createdAt: log.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
};

const getDocumentAuditLogs = async (req, res, next) => {
  try {
    const doc = await Document.findById(req.params.documentId);
    if (!doc) {
      return next(new ApiError(404, 'Document not found'));
    }
    if (doc.owner.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return next(new ApiError(403, 'Permission denied'));
    }

    const logs = await AuditLog.find({ document: doc._id })
      .populate('user', 'name email')
      .populate('document', 'originalName')
      .sort({ createdAt: -1 })
      .limit(100);

    res.status(200).json({
      success: true,
      message: 'Document audit logs fetched successfully',
      data: logs.map((log) => ({
        id: log._id,
        action: log.action,
        ipAddress: log.ipAddress,
        user: log.user ? { id: log.user._id, name: log.user.name, email: log.user.email } : null,
        document: { id: doc._id, name: doc.originalName },
        share: log.share,
        createdAt: log.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getMyAuditLogs, getDocumentAuditLogs };