import mongoose from 'mongoose';

const blockedIPSchema = new mongoose.Schema(
  {
    ipAddress: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    reason: {
      type: String,
      default: 'Blocked by security administrator',
      trim: true,
    },
    blockedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
    blockedByName: {
      type: String,
      default: 'Developer',
    },
  },
  { timestamps: true }
);

const BlockedIP = mongoose.model('BlockedIP', blockedIPSchema);
export default BlockedIP;
