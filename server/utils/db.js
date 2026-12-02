import mongoose from 'mongoose';

const READY_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

/**
 * Return the current MongoDB connection state as a human-readable string.
 */
export function getDbState() {
  return READY_STATES[mongoose.connection.readyState] ?? 'disconnected';
}

/**
 * Connect to MongoDB using MONGODB_URI.
 * Never throws: logs a warning if MONGODB_URI is missing or connection fails.
 */
export async function connectDB(uri = process.env.MONGODB_URI) {
  const trimmed = String(uri || '').trim();
  if (!trimmed) {
    console.warn('[db] MONGODB_URI is not set. Server will run without a database connection.');
    return false;
  }

  try {
    await mongoose.connect(trimmed, { serverSelectionTimeoutMS: 5000 });
    console.log(`[db] MongoDB connected (${mongoose.connection.name || 'default'})`);
    return true;
  } catch (err) {
    console.warn(`[db] Failed to connect to MongoDB: ${err.message}`);
    return false;
  }
}
