import { Badge } from './ui/index.js';

export function getDaysLeftFromDate(deadline, now = new Date()) {
  if (!deadline) return null;
  const match = String(deadline).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const targetMs = match
    ? Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(deadline).getTime();

  if (Number.isNaN(targetMs)) return null;
  const nowMs = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  return Math.round((targetMs - nowMs) / 86_400_000);
}

/**
 * Colour-coded deadline status badge.
 * Supports urgency buckets (overdue, <=7d, <=30d) or matchEngine's <=14d status.
 */
export function DeadlineChip({ deadline, daysLeft: providedDaysLeft, mode = 'match' }) {
  const daysLeft =
    providedDaysLeft !== undefined
      ? providedDaysLeft
      : getDaysLeftFromDate(deadline);

  if (daysLeft === null) {
    return <Badge variant="neutral">Deadline unknown</Badge>;
  }

  if (daysLeft < 0) {
    return (
      <Badge variant="danger">
        Overdue ({Math.abs(daysLeft)}d ago)
      </Badge>
    );
  }

  if (daysLeft === 0) {
    return <Badge variant="danger">Due today</Badge>;
  }

  if (mode === 'urgency') {
    if (daysLeft <= 7) {
      return <Badge variant="warning">Due in {daysLeft}d (&le;7d)</Badge>;
    }
    if (daysLeft <= 30) {
      return <Badge variant="primary">Due in {daysLeft}d (&le;30d)</Badge>;
    }
    return <Badge variant="success">Due in {daysLeft}d</Badge>;
  }

  if (daysLeft <= 14) {
    return <Badge variant="warning">Closing soon · {daysLeft}d left</Badge>;
  }

  return <Badge variant="success">Open · {daysLeft}d left</Badge>;
}
