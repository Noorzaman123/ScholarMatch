import { useState } from 'react';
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
  active: { label: 'Active', variant: 'success' },
  open: { label: 'Open', variant: 'success' },
  unverified: { label: 'Unverified', variant: 'warning' },
  upcoming: { label: 'Upcoming', variant: 'warning' },
  expired: { label: 'Expired', variant: 'danger' },
  closed: { label: 'Closed', variant: 'danger' },
};

export function ScholarshipCard({ scholarship, evaluation = null, profile = null }) {
  const [showRequirements, setShowRequirements] = useState(false);

  const requirementsList = Array.isArray(scholarship.otherRequirements)
    ? scholarship.otherRequirements.filter(Boolean)
    : [];

  const eligMeta = evaluation
    ? ELIGIBILITY_META[evaluation.eligibility] || ELIGIBILITY_META.unknown
    : null;
  const statusMeta =
    STATUS_BADGE[scholarship.status] || { label: scholarship.status || 'Unverified', variant: 'neutral' };

  const levelsText =
    Array.isArray(scholarship.levels) && scholarship.levels.length > 0
      ? scholarship.levels.map((lvl) => DEGREE_LABELS[lvl] || lvl).join(', ')
      : null;

  const fundingText = scholarship.fundingType
    ? FUNDING_LABELS[scholarship.fundingType] || scholarship.fundingType
    : null;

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
              className="hover:text-emerald-700 transition-colors"
            >
              {scholarship.title}
            </Link>
          </h2>
          <p className="text-sm text-slate-600">
            {scholarship.provider || 'Not stated'} ·{' '}
            <span className="font-medium text-slate-800">
              {scholarship.country || 'Not stated'}
            </span>
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-start gap-1 text-left sm:items-end sm:text-right">
          <span className="text-xs font-medium text-slate-500">
            {levelsText || 'Degree: Not stated'}
          </span>
          <span className="text-xs text-slate-600">
            {fundingText || 'Funding: Not stated'}
            {scholarship.amount !== null && scholarship.amount !== undefined
              ? ` · ${scholarship.currency || ''} ${Number(scholarship.amount).toLocaleString()}`
              : ''}
          </span>
        </div>
      </div>

      <p className="text-sm leading-relaxed text-slate-700">
        {scholarship.summary || 'Description not stated on source.'}
      </p>

      {evaluation && <CriteriaBreakdown evaluation={evaluation} />}

      {requirementsList.length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-slate-800">
              Published requirements ({requirementsList.length})
            </span>
            <button
              type="button"
              onClick={() => setShowRequirements((prev) => !prev)}
              className="font-medium text-emerald-700 hover:text-emerald-900 cursor-pointer"
            >
              {showRequirements ? 'Hide' : 'Show'}
            </button>
          </div>
          {!showRequirements ? (
            <p className="mt-1 line-clamp-2 text-slate-600">
              {requirementsList[0]}
            </p>
          ) : (
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-slate-700">
              {requirementsList.map((req, idx) => (
                <li key={`${scholarship.id}-req-${idx}`} className="leading-relaxed">
                  {req}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {evaluation && (
        <ExplainMatchBox
          scholarship={scholarship}
          evaluation={evaluation}
          profile={profile}
        />
      )}

      <div className="flex flex-col justify-between gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center">
        <div className="space-y-0.5 text-xs text-slate-500">
          <div>
            {scholarship.deadline ? (
              <span>
                Deadline:{' '}
                <span className="font-medium text-slate-700">
                  {scholarship.deadline}
                </span>
              </span>
            ) : (
              <span>{scholarship.deadlineNote || 'Deadline: Not stated'}</span>
            )}
            {' · '}
            <span>
              Verified: {scholarship.lastVerified || scholarship.lastFetchedAt || 'Not stated'}
            </span>
          </div>
          <p className="text-[11px] text-amber-800">
            Guide only, check the official site.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {scholarship.attributionUrl && (
            <a
              href={scholarship.attributionUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-slate-500 hover:text-emerald-700"
            >
              StudyQA &nearr;
            </a>
          )}
          {scholarship.sourceUrl && (
            <a
              href={scholarship.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-slate-600 hover:text-emerald-700"
            >
              Official site &nearr;
            </a>
          )}
          <Link to={`/scholarships/${scholarship.id}`}>
            <Button variant="outline" size="sm">
              View details
            </Button>
          </Link>
        </div>
      </div>
    </Card>
  );
}
