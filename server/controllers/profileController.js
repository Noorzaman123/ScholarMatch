import { EMPTY_PROFILE } from '../../shared/constants.js';
import { normalizeProfile, validateProfile } from '../../shared/validation.js';
import { User } from '../models/User.js';

export async function getProfile(req, res) {
  const stored = req.user.profile?.toObject
    ? req.user.profile.toObject()
    : req.user.profile || {};

  res.json({
    profile: {
      ...EMPTY_PROFILE,
      ...stored,
      gpa: stored.gpa ?? '',
      ielts: stored.ielts ?? '',
      graduationYear: stored.graduationYear ?? '',
      fundingNeeded: Array.isArray(stored.fundingNeeded)
        ? stored.fundingNeeded
        : stored.fundingNeeded
          ? [stored.fundingNeeded]
          : [],
    },
  });
}

export async function updateProfile(req, res) {
  const { valid, errors } = validateProfile(req.body);
  if (!valid) {
    const firstError = Object.values(errors)[0] || 'Invalid profile data.';
    res.status(400).json({ message: firstError, fields: errors });
    return;
  }

  const normalized = {
    ...normalizeProfile(req.body),
    updatedAt: new Date(),
  };

  await User.findByIdAndUpdate(
    req.user._id,
    { $set: { profile: normalized } },
    { returnDocument: 'after', runValidators: true }
  );

  res.json({ profile: normalized });
}
