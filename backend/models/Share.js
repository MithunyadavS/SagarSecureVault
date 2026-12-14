const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const shareSchema = new mongoose.Schema(
  {
    document: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      required: [true, 'Document reference is required'],
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Share owner is required'],
      index: true,
    },
    tokenHash: {
      type: String,
      required: [true, 'Token hash is required'],
      unique: true,
    },
    passwordHash: {
      type: String,
      default: null,
      select: false,
    },
    expiresAt: {
      type: Date,
      required: [true, 'Expiration date is required'],
    },
    maxDownloads: {
      type: Number,
      default: null,
      min: [1, 'Maximum downloads must be at least 1'],
    },
    downloadCount: {
      type: Number,
      default: 0,
      min: [0, 'Download count cannot be negative'],
    },
    isRevoked: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

shareSchema.index({ owner: 1, createdAt: -1 });

shareSchema.pre('save', async function () {
  if (!this.isModified('passwordHash') || !this.passwordHash) return;
  if (!this.passwordHash.startsWith('$2')) {
    this.passwordHash = await bcrypt.hash(this.passwordHash, 10);
  }
});

shareSchema.methods.comparePassword = async function (plainPassword) {
  if (!this.passwordHash) return true;
  return bcrypt.compare(plainPassword, this.passwordHash);
};

module.exports = mongoose.model('Share', shareSchema);