import mongoose from 'mongoose';

const securityConfigSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'global',
      unique: true,
    },
    lockdownMode: {
      type: Boolean,
      default: false,
    },
    disableAdmins: {
      type: Boolean,
      default: false,
    },
    disableSuperAdmins: {
      type: Boolean,
      default: false,
    },
    lockdownReason: {
      type: String,
      default: '',
      trim: true,
    },
    rateLimitMaxAttempts: {
      type: Number,
      default: 20,
      min: 3,
      max: 200,
    },
    updatedByName: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

const SecurityConfig = mongoose.model('SecurityConfig', securityConfigSchema);
export default SecurityConfig;
