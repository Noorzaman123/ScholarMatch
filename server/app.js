import express from 'express';
import aiRouter from './routes/ai.js';
import applicationsRouter from './routes/applications.js';
import authRouter from './routes/auth.js';
import healthRouter from './routes/health.js';
import profileRouter from './routes/profile.js';
import scholarshipsRouter from './routes/scholarships.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

function corsMiddleware(req, res, next) {
  const allowedOrigins = String(
    process.env.CLIENT_ORIGIN || 'http://localhost:5173'
  )
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  const origin = req.headers.origin;
  if (origin && (allowedOrigins.includes('*') || allowedOrigins.includes(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
}

export function createApp() {
  const app = express();

  app.use(corsMiddleware);
  app.use(express.json({ limit: '1mb' }));

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/profile', profileRouter);
  app.use('/api/scholarships', scholarshipsRouter);
  app.use('/api/applications', applicationsRouter);
  app.use('/api/ai', aiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp();
