const mongoose = require('mongoose');

const ACTIONS = Object.freeze({
  CREATED: 'CREATED',
  UPDATED: 'UPDATED',
  STATUS_CHANGED: 'STATUS_CHANGED',
  DELETED: 'DELETED',
  RESTORED: 'RESTORED',
  AUTO_EXPIRED: 'AUTO_EXPIRED',
});

const auditLogSchema = new mongoose.Schema(
  {
    contract: { type: mongoose.Schema.Types.ObjectId, ref: 'Contract', required: true },
    action: { type: String, enum: Object.values(ACTIONS), required: true },
    // empty actor means the system did it (like auto expiry)
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    message: String,
    meta: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);

auditLogSchema.index({ contract: 1, createdAt: -1 });

auditLogSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id;
    delete ret._id;
    return ret;
  },
});

module.exports = { AuditLog: mongoose.model('AuditLog', auditLogSchema), ACTIONS };
