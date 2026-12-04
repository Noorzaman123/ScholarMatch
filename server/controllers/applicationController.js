import mongoose from 'mongoose';
import { z } from 'zod';
import { Application, APPLICATION_STATUSES } from '../models/Application.js';
import { Scholarship } from '../models/Scholarship.js';

const createApplicationSchema = z.object({
  scholarshipId: z.string().min(1, 'scholarshipId is required.'),
  status: z.enum(APPLICATION_STATUSES).optional().default('saved'),
  notes: z.string().max(2000).optional().default(''),
});

const updateApplicationSchema = z.object({
  status: z.enum(APPLICATION_STATUSES).optional(),
  notes: z.string().max(2000).optional(),
});

function formatApplication(app) {
  return {
    id: String(app._id),
    scholarshipId: String(app.scholarshipId),
    status: app.status,
    notes: app.notes || '',
    createdAt: app.createdAt,
    updatedAt: app.updatedAt,
  };
}

export async function listApplications(req, res) {
  const apps = await Application.find({ userId: req.user._id })
    .sort({ updatedAt: -1 })
    .lean();
  res.json({ applications: apps.map(formatApplication) });
}

export async function createApplication(req, res) {
  const parsed = createApplicationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      message: parsed.error.issues[0]?.message || 'Invalid application payload.',
    });
    return;
  }

  const { scholarshipId, status, notes } = parsed.data;
  if (!mongoose.isValidObjectId(scholarshipId)) {
    res.status(400).json({ message: 'Invalid scholarship id.' });
    return;
  }

  const scholarship = await Scholarship.findById(scholarshipId).select('_id').lean();
  if (!scholarship) {
    res.status(404).json({ message: 'Scholarship not found.' });
    return;
  }

  const existing = await Application.findOne({
    userId: req.user._id,
    scholarshipId,
  });
  if (existing) {
    res.status(409).json({ message: 'Application already exists for this scholarship.' });
    return;
  }

  const created = await Application.create({
    userId: req.user._id,
    scholarshipId,
    status,
    notes,
  });

  res.status(201).json({ application: formatApplication(created) });
}

export async function updateApplication(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ message: 'Invalid application id.' });
    return;
  }

  const parsed = updateApplicationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      message: parsed.error.issues[0]?.message || 'Invalid application update.',
    });
    return;
  }

  const updates = {};
  if (parsed.data.status !== undefined) updates.status = parsed.data.status;
  if (parsed.data.notes !== undefined) updates.notes = parsed.data.notes;

  const updated = await Application.findOneAndUpdate(
    { _id: id, userId: req.user._id },
    { $set: updates },
    { returnDocument: 'after', runValidators: true }
  );

  if (!updated) {
    res.status(404).json({ message: 'Application not found.' });
    return;
  }

  res.json({ application: formatApplication(updated) });
}

export async function deleteApplication(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ message: 'Invalid application id.' });
    return;
  }

  const deleted = await Application.findOneAndDelete({
    _id: id,
    userId: req.user._id,
  });

  if (!deleted) {
    res.status(404).json({ message: 'Application not found.' });
    return;
  }

  res.json({ message: 'Application deleted.' });
}
