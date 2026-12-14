const mongoose = require('mongoose');

const AUDIT_ACTIONS = [
  'USER_REGISTERED',
  'USER_LOGIN',
  'DOCUMENT_UPLOADED',
  'DOCUMENT_DOWNLOADED',
  'DOCUMENT_DELETED',
  'SHARE_CREATED',
  'SHARE_ACCESSED',
  'SHARE_REVOKED',
  'SHARE_DOWNLOAD',
];

const auditLogSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    document: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      default: null,
    },
    share: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Share',
      default: null,
    },
    action: {
      type: String,
      enum: {
        values: AUDIT_ACTIONS,
        message: 'Unsupported audit action',
      },
      required: [true, 'Audit action is required'],
    },
    ipAddress: {
      type: String,
      required: [true, 'IP address is required'],
      trim: true,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

auditLogSchema.index({ user: 1, createdAt: -1 });
auditLogSchema.index({ document: 1, createdAt: -1 });
auditLogSchema.index({ share: 1, createdAt: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
module.exports.AUDIT_ACTIONS = AUDIT_ACTIONS;