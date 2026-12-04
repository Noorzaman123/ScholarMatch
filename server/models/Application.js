import mongoose from 'mongoose';

export const APPLICATION_STATUSES = [
  'saved',
  'in_progress',
  'submitted',
  'accepted',
  'rejected',
];

const applicationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    scholarshipId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Scholarship',
      required: true,
    },
    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      default: 'saved',
    },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

applicationSchema.index({ userId: 1, scholarshipId: 1 }, { unique: true });

export const Application =
  mongoose.models.Application || mongoose.model('Application', applicationSchema);
