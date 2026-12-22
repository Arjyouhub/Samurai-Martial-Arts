import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
      index: true,
    },
    adminName: {
      type: String,
      default: 'System',
      trim: true,
    },
    adminEmail: {
      type: String,
      default: '',
      trim: true,
    },
    adminRole: {
      type: String,
      default: 'admin',
    },
    action: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    targetType: {
      type: String,
      default: 'System',
      trim: true,
      index: true,
    },
    targetId: {
      type: String,
      default: '',
      trim: true,
    },
    targetLabel: {
      type: String,
      default: '',
      trim: true,
    },
    details: {
      type: String,
      default: '',
      trim: true,
    },
    ipAddress: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

auditLogSchema.index({ createdAt: -1 });

const AuditLog = mongoose.model('AuditLog', auditLogSchema);
export default AuditLog;
