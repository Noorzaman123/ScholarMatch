import mongoose from 'mongoose';

const aiExplanationCacheSchema = new mongoose.Schema(
  {
    cacheKey: { type: String, required: true, unique: true },
    explanation: { type: String, required: true },
  },
  { timestamps: true }
);

export const AiExplanationCache =
  mongoose.models.AiExplanationCache ||
  mongoose.model('AiExplanationCache', aiExplanationCacheSchema);
