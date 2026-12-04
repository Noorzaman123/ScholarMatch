import mongoose from 'mongoose';

const profileSchema = new mongoose.Schema(
  {
    gpa: { type: Number, default: null },
    degreeLevel: { type: String, default: '' },
    fieldOfStudy: { type: String, default: '' },
    targetCountries: { type: [String], default: [] },
    nationality: { type: String, default: '' },
    ielts: { type: Number, default: null },
    graduationYear: { type: Number, default: null },
    fundingNeeded: { type: [String], default: [] },
    updatedAt: { type: Date, default: null },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['student', 'admin'], default: 'student' },
    profile: { type: profileSchema, default: () => ({}) },
  },
  { timestamps: true }
);

export const User = mongoose.models.User || mongoose.model('User', userSchema);
