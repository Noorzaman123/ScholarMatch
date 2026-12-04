import mongoose from 'mongoose';

export const SCHOLARSHIP_STATUSES = ['active', 'expired', 'unverified', 'removed'];
export const STUDY_LEVELS = ['bachelor', 'master', 'phd', 'postdoc'];

const languageRequirementSchema = new mongoose.Schema(
  {
    language: { type: String, default: null, trim: true },
    test: { type: String, default: null, trim: true },
    minScore: { type: String, default: null, trim: true },
  },
  { _id: false }
);

const scholarshipSchema = new mongoose.Schema(
  {
    // Metadata
    source: { type: String, required: true, trim: true },
    externalId: { type: String, required: true, trim: true },
    sourceUrl: { type: String, required: true, trim: true },
    attributionUrl: { type: String, default: null, trim: true },
    contentHash: { type: String, required: true, trim: true },
    lastFetchedAt: { type: Date, required: true },
    lastVerified: { type: Date, default: null },
    status: {
      type: String,
      enum: SCHOLARSHIP_STATUSES,
      default: 'unverified',
    },

    // Details
    title: { type: String, required: true, trim: true },
    provider: { type: String, default: null, trim: true },
    description: { type: String, default: null },
    applicationUrl: { type: String, default: null, trim: true },
    amount: { type: Number, default: null },
    currency: { type: String, default: null, trim: true },
    fullyFunded: { type: Boolean, default: null },
    applicationsOpen: { type: Boolean, default: null },
    deadline: { type: Date, default: null },
    deadlineNote: { type: String, default: null },

    // Eligibility (null = unknown, [] = explicitly no restriction)
    studyLevels: {
      type: [{ type: String, enum: STUDY_LEVELS }],
      default: null,
    },
    fieldsOfStudy: { type: [String], default: null },
    destinationCountries: { type: [String], default: null },
    eligibleNationalities: { type: [String], default: null },
    minGpa: { type: Number, default: null },
    languageRequirements: { type: [languageRequirementSchema], default: null },
    otherRequirements: { type: [String], default: null },
  },
  {
    timestamps: true,
  }
);

scholarshipSchema.index({ source: 1, externalId: 1 }, { unique: true });
scholarshipSchema.index({ status: 1, deadline: 1 });

export const Scholarship =
  mongoose.models.Scholarship || mongoose.model('Scholarship', scholarshipSchema);
