import { Link } from 'react-router-dom';
import { DEGREE_LEVELS, FUNDING_TYPES } from '@shared/constants';
import { Badge, Button, Card } from './ui/index.js';
import { CriteriaBreakdown } from './CriteriaBreakdown.jsx';
import { DeadlineChip } from './DeadlineChip.jsx';
import { ExplainMatchBox } from './ExplainMatchBox.jsx';

const DEGREE_LABELS = Object.fromEntries(
  DEGREE_LEVELS.map((d) => [d.value, d.label])
);
const FUNDING_LABELS = Object.fromEntries(
  FUNDING_TYPES.map((f) => [f.value, f.label])
);

const ELIGIBILITY_META = {
  eligible: { label: 'Eligible', variant: 'success' },
  partial: { label: 'Partial Match', variant: 'warning' },
  not_eligible: { label: 'Not Eligible', variant: 'danger' },
  unknown: { label: 'Unknown', variant: 'neutral' },
};

const STATUS_BADGE = {
  open: { label: 'Open', variant: 'success' },
  upcoming: { label: 'Upcoming', variant: 'warning' },
  closed: { label: 'Closed', variant: 'danger' },
};

export function ScholarshipCard({ scholarship, evaluation = null, profile = null }) {
  const eligMeta = evaluation
    ? ELIGIBILITY_META[evaluation.eligibility] || ELIGIBILITY_META.unknown
    : null;
  const statusMeta =
    STATUS_BADGE[scholarship.status] || { label: scholarship.status, variant: 'neutral' };

  const levelsText = (scholarship.levels || [])
    .map((lvl) => DEGREE_LABELS[lvl] || lvl)
    .join(', ');

  const fundingText =
    FUNDING_LABELS[scholarship.fundingType] || scholarship.fundingType;

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {eligMeta ? (
              <>
                <Badge variant={eligMeta.variant}>{eligMeta.label}</Badge>
                <Badge variant="primary">{evaluation.score}% match</Badge>
              </>
            ) : (
              <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
            )}
            <DeadlineChip
              deadline={scholarship.deadline}
              daysLeft={evaluation?.daysLeft}
            />
          </div>

          <h2 className="pt-1 text-lg font-semibold text-slate-900">
            <Link
              to={`/scholarships/${scholarship.id}`}
              className="hover:text-indigo-600 transition-colors"
            >
              {scholarship.title}
            </Link>
          </h2>
          <p className="text-sm text-slate-600">
            {scholarship.provider} ·{' '}
            <span className="font-medium text-slate-800">
              {scholarship.country}
            </span>
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-start gap-1 text-left sm:items-end sm:text-right">
          <span className="text-xs font-medium text-slate-500">
            {levelsText || 'Degree unspecified'}
          </span>
          <span className="text-xs text-slate-600">
            {fundingText}
            {scholarship.amount
              ? ` · ${scholarship.currency || ''} ${Number(scholarship.amount).toLocaleString()}`
              : ''}
          </span>
        </div>
      </div>

      <p className="text-sm leading-relaxed text-slate-700">
        {scholarship.summary}
      </p>

      {evaluation && <CriteriaBreakdown evaluation={evaluation} />}

      {evaluation && (
        <ExplainMatchBox
          scholarship={scholarship}
          evaluation={evaluation}
          profile={profile}
        />
      )}

      <div className="flex flex-col justify-between gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center">
        <div className="text-xs text-slate-500">
          {scholarship.deadline ? (
            <span>
              Deadline:{' '}
              <span className="font-medium text-slate-700">
                {scholarship.deadline}
              </span>
            </span>
          ) : (
            <span>{scholarship.deadlineNote || 'Deadline varies by cycle.'}</span>
          )}
        </div>

        <Link to={`/scholarships/${scholarship.id}`}>
          <Button variant="outline" size="sm">
            View details
          </Button>
        </Link>
      </div>
    </Card>
  );
}
