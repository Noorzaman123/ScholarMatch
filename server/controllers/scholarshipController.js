import mongoose from 'mongoose';
import { z } from 'zod';
import { Scholarship, SCHOLARSHIP_STATUSES, STUDY_LEVELS } from '../models/Scholarship.js';

const STUDY_LEVEL_ALIAS = {
  bachelors: 'bachelor',
  masters: 'master',
  bachelor: 'bachelor',
  master: 'master',
  phd: 'phd',
  postdoc: 'postdoc',
};

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function buildScholarshipFilter(query = {}) {
  const filter = {};

  const rawStatus = String(query.status || 'active').trim().toLowerCase();
  if (rawStatus === 'all') {
    filter.status = { $ne: 'removed' };
  } else if (rawStatus.includes(',')) {
    const statuses = rawStatus
      .split(',')
      .map((s) => s.trim())
      .filter((s) => SCHOLARSHIP_STATUSES.includes(s) && s !== 'removed');
    filter.status = statuses.length > 0 ? { $in: statuses } : 'active';
  } else if (SCHOLARSHIP_STATUSES.includes(rawStatus)) {
    filter.status = rawStatus;
  } else {
    filter.status = 'active';
  }

  const q = String(query.q || '').trim();
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [
      { title: rx },
      { provider: rx },
      { description: rx },
      { destinationCountries: rx },
    ];
  }

  const rawLevel = String(query.studyLevel || '').trim().toLowerCase();
  const mappedLevel = STUDY_LEVEL_ALIAS[rawLevel];
  if (mappedLevel && STUDY_LEVELS.includes(mappedLevel)) {
    filter.studyLevels = mappedLevel;
  }

  const country = String(query.country || '').trim();
  if (country) {
    filter.destinationCountries = new RegExp(`^${escapeRegex(country)}$`, 'i');
  }

  if (query.fullyFunded === 'true') {
    filter.fullyFunded = true;
  } else if (query.fullyFunded === 'false') {
    filter.fullyFunded = false;
  }

  return filter;
}

export async function listScholarships(req, res) {
  const filter = buildScholarshipFilter(req.query);
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const requestedLimit = Number.parseInt(req.query.limit, 10) || 20;
  const limit = Math.min(50, Math.max(1, requestedLimit));
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    Scholarship.find(filter)
      .sort({ deadline: 1, updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Scholarship.countDocuments(filter),
  ]);

  res.json({
    items,
    page,
    limit,
    total,
  });
}

export async function getScholarshipById(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ message: 'Invalid scholarship id.' });
    return;
  }

  const item = await Scholarship.findOne({
    _id: id,
    status: { $ne: 'removed' },
  }).lean();

  if (!item) {
    res.status(404).json({ message: 'Scholarship not found.' });
    return;
  }

  res.json({ item });
}

const createScholarshipSchema = z.object({
  title: z.string().min(1),
  provider: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  sourceUrl: z.string().url(),
  applicationUrl: z.string().nullable().optional(),
  amount: z.number().nullable().optional(),
  currency: z.string().nullable().optional(),
  fullyFunded: z.boolean().nullable().optional(),
  applicationsOpen: z.boolean().nullable().optional(),
  deadline: z.string().nullable().optional(),
  deadlineNote: z.string().nullable().optional(),
  studyLevels: z.array(z.enum(STUDY_LEVELS)).nullable().optional(),
  fieldsOfStudy: z.array(z.string()).nullable().optional(),
  destinationCountries: z.array(z.string()).nullable().optional(),
  eligibleNationalities: z.array(z.string()).nullable().optional(),
  minGpa: z.number().nullable().optional(),
  languageRequirements: z
    .array(
      z.object({
        language: z.string(),
        test: z.string().nullable().optional(),
        minScore: z.union([z.string(), z.number()]).nullable().optional(),
      })
    )
    .nullable()
    .optional(),
  otherRequirements: z.array(z.string()).nullable().optional(),
  status: z.enum(SCHOLARSHIP_STATUSES).optional(),
});

export async function createScholarship(req, res) {
  const parsed = createScholarshipSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      message: parsed.error.issues[0]?.message || 'Invalid scholarship payload.',
    });
    return;
  }

  const now = new Date();
  const data = parsed.data;
  const doc = await Scholarship.create({
    source: 'manual-admin',
    externalId: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    contentHash: `manual-${Date.now()}`,
    lastFetchedAt: now,
    lastVerified: now,
    status: data.status || 'active',
    ...data,
    deadline: data.deadline ? new Date(data.deadline) : null,
  });

  res.status(201).json({ item: doc });
}

export async function updateScholarship(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ message: 'Invalid scholarship id.' });
    return;
  }

  const parsed = createScholarshipSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      message: parsed.error.issues[0]?.message || 'Invalid update payload.',
    });
    return;
  }

  const updates = { ...parsed.data };
  if ('deadline' in updates) {
    updates.deadline = updates.deadline ? new Date(updates.deadline) : null;
  }

  const item = await Scholarship.findByIdAndUpdate(
    id,
    { $set: updates },
    { returnDocument: 'after', runValidators: true }
  );

  if (!item) {
    res.status(404).json({ message: 'Scholarship not found.' });
    return;
  }

  res.json({ item });
}

export async function deleteScholarship(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ message: 'Invalid scholarship id.' });
    return;
  }

  const deleted = await Scholarship.findByIdAndUpdate(
    id,
    { $set: { status: 'removed' } },
    { returnDocument: 'after' }
  );

  if (!deleted) {
    res.status(404).json({ message: 'Scholarship not found.' });
    return;
  }

  res.json({ message: 'Scholarship removed.' });
}
