import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(serverDir, '..');

/**
 * Load environment variables from .env without crashing if the file is missing.
 * Checks server/.env first, then the repository root .env.
 */
export function loadEnv() {
  const candidates = [
    path.join(serverDir, '.env'),
    path.join(repoRoot, '.env'),
  ];

  for (const envPath of candidates) {
    try {
      process.loadEnvFile(envPath);
    } catch (err) {
      if (err?.code !== 'ENOENT') {
        console.warn(`[env] Warning loading ${envPath}: ${err.message}`);
      }
    }
  }
}
