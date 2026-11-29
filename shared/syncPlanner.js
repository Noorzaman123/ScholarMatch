import { contentHash } from './hash.js';

const MS_PER_DAY = 86_400_000;
const SYNC_META_KEYS = new Set([
  '_id',
  'contentHash',
  'lastFetchedAt',
  'lastVerified',
  'verifiedByHuman',
  'status',
  'createdAt',
  'updatedAt',
]);

function getRecordKey(record = {}) {
  if (record.source && record.externalId) {
    return `${record.source}::${record.externalId}`;
  }
  if (record.externalId) {
    return String(record.externalId);
  }
  return String(record.id || '');
}

function stripSyncMetadata(record = {}) {
  const clean = {};
  for (const [k, v] of Object.entries(record)) {
    if (!SYNC_META_KEYS.has(k)) {
      clean[k] = v;
    }
  }
  return clean;
}

function getRecordHash(record = {}) {
  if (record.contentHash) {
    return record.contentHash;
  }
  return contentHash(stripSyncMetadata(record));
}

function toUtcMidnightMs(input) {
  if (input === null || input === undefined || input === '') return null;

  if (typeof input === 'string') {
    const match = input.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (match) {
      return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    }
  }

  const parsed = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(parsed.getTime())) return null;

  return Date.UTC(
    parsed.getUTCFullYear(),
    parsed.getUTCMonth(),
    parsed.getUTCDate()
  );
}

function isDeadlineExpired(deadline, now) {
  const deadlineMs = toUtcMidnightMs(deadline);
  const nowMs = toUtcMidnightMs(now);
  if (deadlineMs === null || nowMs === null) return false;
  return Math.round((deadlineMs - nowMs) / MS_PER_DAY) < 0;
}

/**
 * Pure sync planner comparing existing cached records against incoming fetched records.
 *
 * Rules:
 * - New record -> toInsert
 * - Unchanged contentHash -> toTouch (update fetch timestamp only)
 * - Changed contentHash & !verifiedByHuman -> toUpdate
 * - Changed contentHash & verifiedByHuman -> conflicts (never overwrite human-verified data)
 * - Existing record not seen in incoming -> toMarkRemoved (only when fetchComplete === true)
 * - Active record with deadline < now -> toMarkExpired
 *
 * @param {Array<object>} existingRecords
 * @param {Array<object>} incomingRecords
 * @param {Date|string|number} [now=new Date()]
 * @param {{ fetchComplete?: boolean }} [options={}]
 */
export function planSync(
  existingRecords = [],
  incomingRecords = [],
  now = new Date(),
  options = {}
) {
  let referenceNow = now;
  let fetchComplete = Boolean(options?.fetchComplete);

  // Support optional `{ now, fetchComplete }` object passed as 3rd argument
  if (
    now &&
    typeof now === 'object' &&
    !(now instanceof Date) &&
    ('now' in now || 'fetchComplete' in now)
  ) {
    referenceNow = now.now ?? new Date();
    fetchComplete = Boolean(now.fetchComplete);
  }

  const toInsert = [];
  const toUpdate = [];
  const toTouch = [];
  const toMarkRemoved = [];
  const toMarkExpired = [];
  const conflicts = [];

  const existingByKey = new Map();
  for (const record of existingRecords || []) {
    const key = getRecordKey(record);
    if (key) existingByKey.set(key, record);
  }

  const seenKeys = new Set();

  for (const incoming of incomingRecords || []) {
    const key = getRecordKey(incoming);
    if (!key) continue;

    seenKeys.add(key);
    const incomingHash = getRecordHash(incoming);
    const existing = existingByKey.get(key);

    if (!existing) {
      const expired = isDeadlineExpired(incoming.deadline, referenceNow);
      toInsert.push({
        key,
        incoming,
        contentHash: incomingHash,
        status: expired ? 'expired' : incoming.status || 'open',
      });
      if (expired) {
        toMarkExpired.push({
          key,
          record: incoming,
          deadline: incoming.deadline,
        });
      }
      continue;
    }

    const existingHash = getRecordHash(existing);
    if (incomingHash === existingHash) {
      toTouch.push({
        key,
        existing,
        incoming,
        contentHash: existingHash,
      });

      const effectiveDeadline = incoming.deadline ?? existing.deadline;
      if (
        existing.status !== 'expired' &&
        isDeadlineExpired(effectiveDeadline, referenceNow)
      ) {
        toMarkExpired.push({
          key,
          existing,
          record: incoming,
          deadline: effectiveDeadline,
        });
      }
      continue;
    }

    // Content hash changed
    if (existing.verifiedByHuman) {
      conflicts.push({
        key,
        existing,
        incoming,
        previousHash: existingHash,
        incomingHash,
        reason: 'Incoming content differs from a human-verified record.',
      });
      if (
        existing.status !== 'expired' &&
        isDeadlineExpired(existing.deadline, referenceNow)
      ) {
        toMarkExpired.push({
          key,
          existing,
          record: existing,
          deadline: existing.deadline,
        });
      }
      continue;
    }

    toUpdate.push({
      key,
      existing,
      incoming,
      previousHash: existingHash,
      contentHash: incomingHash,
    });

    if (
      incoming.status !== 'expired' &&
      isDeadlineExpired(incoming.deadline, referenceNow)
    ) {
      toMarkExpired.push({
        key,
        existing,
        record: incoming,
        deadline: incoming.deadline,
      });
    }
  }

  // Unseen existing records
  for (const [key, existing] of existingByKey.entries()) {
    if (seenKeys.has(key)) continue;

    if (fetchComplete) {
      if (existing.status !== 'removed') {
        toMarkRemoved.push({
          key,
          existing,
          reason: 'Record missing from a complete sync fetch.',
        });
      }
    } else if (
      existing.status !== 'expired' &&
      existing.status !== 'removed' &&
      isDeadlineExpired(existing.deadline, referenceNow)
    ) {
      toMarkExpired.push({
        key,
        existing,
        record: existing,
        deadline: existing.deadline,
      });
    }
  }

  return {
    toInsert,
    toUpdate,
    toTouch,
    toMarkRemoved,
    toMarkExpired,
    conflicts,
  };
}
