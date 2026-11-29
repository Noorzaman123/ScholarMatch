import { createHash } from 'node:crypto';

/**
 * Recursively normalize a value so object keys are sorted deterministically
 * while array element order is preserved.
 */
export function canonicalize(value) {
  if (value === null || value === undefined) {
    return value ?? null;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (Array.isArray(value)) {
    return value.map((item) => canonicalize(item));
  }

  if (typeof value === 'object') {
    const sorted = {};
    for (const key of Object.keys(value).sort()) {
      if (value[key] !== undefined) {
        sorted[key] = canonicalize(value[key]);
      }
    }
    return sorted;
  }

  return value;
}

/**
 * Serialize a record with stable key ordering.
 */
export function stableStringify(record) {
  return JSON.stringify(canonicalize(record));
}

/**
 * Compute a deterministic SHA-256 hex content hash for a record.
 */
export function contentHash(record) {
  return createHash('sha256')
    .update(stableStringify(record))
    .digest('hex');
}
