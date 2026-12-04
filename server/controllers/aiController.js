import mongoose from 'mongoose';
import { z } from 'zod';
import { AiExplanationCache } from '../models/AiExplanationCache.js';
import { Scholarship } from '../models/Scholarship.js';
import { callLLM } from '../services/llm.js';
import { hashText } from '../utils/html.js';

const explainSchema = z.object({
  scholarshipId: z.string().min(1),
  evaluation: z.object({
    eligibility: z.string(),
    score: z.number(),
    met: z.array(z.object({ criterion: z.string(), message: z.string() })).default([]),
    missing: z.array(z.object({ criterion: z.string(), message: z.string() })).default([]),
    unknown: z.array(z.object({ criterion: z.string(), message: z.string() })).default([]),
    deadlineStatus: z.string().optional(),
    daysLeft: z.number().nullable().optional(),
  }),
});

export async function explainMatch(req, res) {
  const parsed = explainSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      message: parsed.error.issues[0]?.message || 'Invalid explain-match payload.',
    });
    return;
  }

  const { scholarshipId, evaluation } = parsed.data;
  if (!mongoose.isValidObjectId(scholarshipId)) {
    res.status(400).json({ message: 'Invalid scholarship id.' });
    return;
  }

  const scholarship = await Scholarship.findById(scholarshipId)
    .select('title provider destinationCountries deadline otherRequirements')
    .lean();
  if (!scholarship) {
    res.status(404).json({ message: 'Scholarship not found.' });
    return;
  }

  const cacheKey = hashText(
    JSON.stringify({
      scholarshipId,
      eligibility: evaluation.eligibility,
      score: evaluation.score,
      met: evaluation.met,
      missing: evaluation.missing,
      unknown: evaluation.unknown,
      deadlineStatus: evaluation.deadlineStatus ?? null,
    })
  );

  const cached = await AiExplanationCache.findOne({ cacheKey }).lean();
  if (cached?.explanation) {
    res.json({
      explanation: cached.explanation,
      cached: true,
      disclaimer: 'Guide only, check the official site before applying.',
    });
    return;
  }

  const messages = [
    {
      role: 'system',
      content:
        'You explain scholarship eligibility results in clear, concise plain English for a student. NEVER override or contradict the deterministic evaluation status (eligible / partial / not_eligible / unknown). Mention what criteria were met, what is missing, and what is unknown. Keep it under 160 words.',
    },
    {
      role: 'user',
      content: JSON.stringify({
        scholarshipTitle: scholarship.title,
        provider: scholarship.provider,
        countries: scholarship.destinationCountries,
        evaluation,
        additionalNotes: (scholarship.otherRequirements || []).slice(0, 5),
      }),
    },
  ];

  const llmRes = await callLLM(messages, { temperature: 0.2 });
  if (llmRes.error || !llmRes.content) {
    res.status(llmRes.status || 503).json({
      message: llmRes.error || 'AI explanation service unavailable.',
    });
    return;
  }

  const explanation = llmRes.content.trim();
  await AiExplanationCache.findOneAndUpdate(
    { cacheKey },
    { $set: { cacheKey, explanation } },
    { upsert: true }
  );

  res.json({
    explanation,
    cached: false,
    disclaimer: 'Guide only, check the official site before applying.',
  });
}
