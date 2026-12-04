import mongoose from 'mongoose';
import { loadEnv } from '../utils/env.js';
import { connectDB } from '../utils/db.js';
import { runSync } from '../services/syncService.js';

loadEnv();

async function main() {
  const connected = await connectDB();
  if (!connected) {
    console.error('[sync] Fatal: cannot run sync without a MongoDB connection.');
    process.exitCode = 1;
    return;
  }

  try {
    await runSync();
  } catch (err) {
    console.error(`[sync] Fatal error: ${err.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
}

await main();
