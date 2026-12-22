import mongoose from 'mongoose';

const activeSessionSchema = new mongoose.Schema(
  {
    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      required: true,
      index: true,
    },
    adminName: {
      type: String,
      default: '',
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
    ipAddress: {
      type: String,
      default: '',
    },
    deviceType: {
      type: String,
      default: 'Desktop',
    },
    os: {
      type: String,
      default: 'Unknown OS',
    },
    browser: {
      type: String,
      default: 'Unknown Browser',
    },
    userAgent: {
      type: String,
      default: '',
    },
    loginAt: {
      type: Date,
      default: Date.now,
    },
    lastActiveAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    isRevoked: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  { timestamps: true }
);

const ActiveSession = mongoose.model('ActiveSession', activeSessionSchema);
export default ActiveSession;
