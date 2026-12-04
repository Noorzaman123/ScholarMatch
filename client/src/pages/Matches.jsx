import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FUNDING_TYPES } from '@shared/constants';
import { matchesFundingPreference, rankScholarships } from '@shared/matchEngine';
import { getProfileCompleteness } from '@shared/validation';
import { getProfile } from '../api/profile.js';
import { listScholarships } from '../api/scholarships.js';
import { useToast } from '../context/ToastContext.jsx';
import { ScholarshipCard } from '../components/ScholarshipCard.jsx';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Spinner,
} from '../components/ui/index.js';

const FUNDING_LABELS = Object.fromEntries(
  FUNDING_TYPES.map((f) => [f.value, f.label])
);

export function Matches() {
  const [profile, setProfile] = useState(null);
  const [scholarships, setScholarships] = useState([]);
  const [hideFundingMismatches, setHideFundingMismatches] = useState(true);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    let active = true;
    Promise.all([getProfile(), listScholarships()])
      .then(([loadedProfile, loadedScholarships]) => {
        if (!active) return;
        setProfile(loadedProfile);
        setScholarships(loadedScholarships);
      })
      .catch((err) => {
        if (active) {
          toast.error(err.message || 'Failed to load matches.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [toast]);

  const completeness = useMemo(
    () => getProfileCompleteness(profile),
    [profile]
  );

  const rankedItems = useMemo(() => {
    const byId = new Map(scholarships.map((s) => [s.id, s]));
    const mapped = rankScholarships(profile || {}, scholarships).map(
      (evaluation) => ({
        evaluation,
        scholarship: byId.get(evaluation.scholarshipId),
      })
    );

    if (!hideFundingMismatches || !profile?.fundingNeeded?.length) {
      return mapped;
    }

    return mapped.filter(
      ({ scholarship }) =>
        !scholarship ||
        matchesFundingPreference(profile.fundingNeeded, scholarship.fundingType) !== false
    );
  }, [profile, scholarships, hideFundingMismatches]);

  const counts = useMemo(() => {
    return rankedItems.reduce(
      (acc, { evaluation }) => {
        acc[evaluation.eligibility] = (acc[evaluation.eligibility] || 0) + 1;
        return acc;
      },
      { eligible: 0, partial: 0, unknown: 0, not_eligible: 0 }
    );
  }, [rankedItems]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Spinner size="lg" label="Evaluating scholarship matches..." />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Scholarship Matches
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Rule-based evaluation ranked by eligibility, match score, and active deadlines.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="success">{counts.eligible} Eligible</Badge>
          <Badge variant="warning">{counts.partial} Partial</Badge>
          <Badge variant="neutral">{counts.unknown} Unknown</Badge>
          <Badge variant="danger">{counts.not_eligible} Not Eligible</Badge>
        </div>
      </div>

      {completeness < 100 && (
        <Card className="mt-6 border-amber-200 bg-amber-50/70">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-amber-900">
                Your profile is {completeness}% complete
              </p>
              <p className="mt-0.5 text-xs text-amber-800">
                Missing profile fields show as unknown criteria below. Complete your profile for more accurate matching.
              </p>
            </div>
            <Link to="/profile" className="shrink-0">
              <Button size="sm">Complete Profile</Button>
            </Link>
          </div>
        </Card>
      )}

      {profile?.fundingNeeded?.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm">
          <div className="flex flex-wrap items-center gap-2 text-slate-600">
            <span className="font-medium text-slate-800">Funding preferences:</span>
            {profile.fundingNeeded.map((val) => (
              <Badge key={val} variant="primary">
                {FUNDING_LABELS[val] || val}
              </Badge>
            ))}
          </div>
          <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={hideFundingMismatches}
              onChange={(e) => setHideFundingMismatches(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
            />
            <span>Hide funding mismatches</span>
          </label>
        </div>
      )}

      <div className="mt-6 space-y-4">
        {rankedItems.length === 0 ? (
          <EmptyState
            title="No scholarships available"
            description="No scholarship records were returned by the API layer."
          />
        ) : (
          rankedItems.map(({ scholarship, evaluation }) =>
            scholarship ? (
              <ScholarshipCard
                key={scholarship.id}
                scholarship={scholarship}
                evaluation={evaluation}
                profile={profile}
              />
            ) : null
          )
        )}
      </div>

      <p className="mt-8 text-center text-xs text-slate-500">
        Eligibility results and listed deadlines are a{' '}
        <span className="font-medium text-slate-700">
          guide only, check the official site
        </span>{' '}
        before applying.
      </p>
    </div>
  );
}
