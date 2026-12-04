import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { DEGREE_LEVELS, FUNDING_TYPES } from '@shared/constants';
import { evaluateScholarship } from '@shared/matchEngine';
import {
  createApplication,
  listApplications,
  updateApplication,
} from '../api/applications.js';
import { getProfile } from '../api/profile.js';
import { getScholarshipById } from '../api/scholarships.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { CriteriaBreakdown } from '../components/CriteriaBreakdown.jsx';
import { DeadlineChip } from '../components/DeadlineChip.jsx';
import { ExplainMatchBox } from '../components/ExplainMatchBox.jsx';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Spinner,
} from '../components/ui/index.js';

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

const APP_STATUS_LABELS = {
  saved: 'Saved',
  in_progress: 'In Progress',
  submitted: 'Submitted',
  accepted: 'Accepted',
  rejected: 'Rejected',
};

function formatListOrUnknown(list, mapper) {
  if (list === null || list === undefined) return 'Not stated';
  if (!Array.isArray(list) || list.length === 0) return 'Any / Open';
  return list.map((item) => (mapper ? mapper(item) : item)).join(', ');
}

export function ScholarshipDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();

  const [scholarship, setScholarship] = useState(null);
  const [profile, setProfile] = useState(null);
  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [actionLoading, setActionLoading] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);
    setErrorMsg('');

    Promise.all([
      getScholarshipById(id),
      isAuthenticated ? getProfile().catch(() => null) : Promise.resolve(null),
      isAuthenticated ? listApplications().catch(() => []) : Promise.resolve([]),
    ])
      .then(([item, loadedProfile, apps]) => {
        if (!active) return;
        setScholarship(item);
        setProfile(loadedProfile);
        setApplication(apps.find((a) => a.scholarshipId === item.id) || null);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err?.message || 'Scholarship not found.');
        setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, isAuthenticated]);

  const evaluation = useMemo(() => {
    if (!isAuthenticated || !scholarship) return null;
    return evaluateScholarship(profile || {}, scholarship);
  }, [isAuthenticated, profile, scholarship]);

  const handleTrackAction = async (targetStatus) => {
    if (!isAuthenticated) {
      toast.info('Please sign in to save or track scholarships.');
      navigate('/login', { state: { from: { pathname: `/scholarships/${id}` } } });
      return;
    }

    setActionLoading(targetStatus);
    try {
      if (!application) {
        const created = await createApplication({
          scholarshipId: scholarship.id,
          status: targetStatus,
        });
        setApplication(created);
        toast.success(
          targetStatus === 'in_progress'
            ? 'Application started and added to your tracker.'
            : 'Scholarship saved to your tracker.'
        );
      } else if (application.status !== targetStatus) {
        const updated = await updateApplication(application.id, {
          status: targetStatus,
        });
        setApplication(updated);
        toast.success(
          `Application status updated to ${APP_STATUS_LABELS[targetStatus] || targetStatus}.`
        );
      }
    } catch (err) {
      toast.error(err.message || 'Could not update application tracker.');
    } finally {
      setActionLoading('');
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Spinner size="lg" label="Loading scholarship details..." />
      </div>
    );
  }

  if (notFound || !scholarship) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <EmptyState
          title="Scholarship not found"
          description={errorMsg || 'This scholarship record may have been removed or the URL is incorrect.'}
          action={
            <Link to="/scholarships">
              <Button>Browse Scholarships</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const criteria = scholarship.criteria || {};
  const eligMeta = evaluation
    ? ELIGIBILITY_META[evaluation.eligibility] || ELIGIBILITY_META.unknown
    : null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-4">
        <Link
          to="/scholarships"
          className="text-sm font-medium text-emerald-700 hover:text-emerald-600"
        >
          &larr; Back to Scholarships
        </Link>
      </div>

      <Card>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={
                  scholarship.status === 'active' || scholarship.status === 'open'
                    ? 'success'
                    : scholarship.status === 'unverified' || scholarship.status === 'upcoming'
                      ? 'warning'
                      : 'danger'
                }
              >
                {scholarship.status}
              </Badge>
              <DeadlineChip
                deadline={scholarship.deadline}
                daysLeft={evaluation?.daysLeft}
              />
              {application && (
                <Badge variant="primary">
                  Tracked: {APP_STATUS_LABELS[application.status] || application.status}
                </Badge>
              )}
            </div>

            <h1 className="text-2xl font-bold text-slate-900">
              {scholarship.title}
            </h1>
            <p className="text-sm text-slate-600">
              {scholarship.provider || 'Not stated'} ·{' '}
              <span className="font-medium text-slate-800">
                {scholarship.country || 'Not stated'}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              loading={actionLoading === 'saved'}
              disabled={application?.status === 'saved'}
              onClick={() => handleTrackAction('saved')}
            >
              {application?.status === 'saved' ? 'Saved' : 'Save'}
            </Button>
            <Button
              size="sm"
              loading={actionLoading === 'in_progress'}
              disabled={application?.status === 'in_progress'}
              onClick={() => handleTrackAction('in_progress')}
            >
              {application?.status === 'in_progress'
                ? 'In Progress'
                : 'Start application'}
            </Button>
          </div>
        </div>

        {application && (
          <div className="mt-3 text-xs text-slate-600">
            Manage status and notes in your{' '}
            <Link
              to="/applications"
              className="font-medium text-emerald-700 hover:text-emerald-600"
            >
              Application Tracker &rarr;
            </Link>
          </div>
        )}

        <div className="mt-6 grid gap-4 border-y border-slate-100 py-4 text-sm sm:grid-cols-2 md:grid-cols-4">
          <div>
            <p className="text-xs font-medium text-slate-500">Degree Levels</p>
            <p className="mt-0.5 font-medium text-slate-900">
              {Array.isArray(scholarship.levels) && scholarship.levels.length > 0
                ? scholarship.levels.map((l) => DEGREE_LABELS[l] || l).join(', ')
                : 'Not stated'}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Funding</p>
            <p className="mt-0.5 font-medium text-slate-900">
              {scholarship.fundingType
                ? FUNDING_LABELS[scholarship.fundingType] || scholarship.fundingType
                : 'Not stated'}
              {scholarship.amount !== null && scholarship.amount !== undefined
                ? ` (${scholarship.currency || ''} ${Number(scholarship.amount).toLocaleString()})`
                : ''}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Deadline</p>
            <p className="mt-0.5 font-medium text-slate-900">
              {scholarship.deadline || 'Not stated'}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Last Verified / Fetched</p>
            <p className="mt-0.5 font-medium text-slate-900">
              {scholarship.lastVerified || scholarship.lastFetchedAt || 'Not stated'}
            </p>
          </div>
        </div>

        <div className="mt-6 space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Overview</h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-700">
              {scholarship.summary || 'Not stated'}
            </p>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Eligibility &amp; Requirements
            </h2>
            {Array.isArray(scholarship.otherRequirements) &&
            scholarship.otherRequirements.length > 0 ? (
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
                {scholarship.otherRequirements.map((req, idx) => (
                  <li key={idx}>{req}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-sm leading-relaxed text-slate-700">
                {scholarship.eligibilityText || 'Not stated'}
              </p>
            )}
            {scholarship.deadlineNote && (
              <p className="mt-2 text-xs text-slate-500">
                Deadline note: {scholarship.deadlineNote}
              </p>
            )}
          </div>

          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Structured Criteria
            </h2>
            <dl className="mt-2 grid gap-3 rounded-lg border border-slate-100 bg-slate-50 p-4 text-xs sm:grid-cols-2">
              <div>
                <dt className="font-medium text-slate-500">Minimum GPA</dt>
                <dd className="mt-0.5 font-semibold text-slate-800">
                  {criteria.minGpa ?? 'Not stated'}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-slate-500">Minimum IELTS</dt>
                <dd className="mt-0.5 font-semibold text-slate-800">
                  {criteria.minIelts ?? 'Not stated'}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-slate-500">Degree Levels</dt>
                <dd className="mt-0.5 font-semibold text-slate-800">
                  {formatListOrUnknown(
                    criteria.degreeLevels,
                    (v) => DEGREE_LABELS[v] || v
                  )}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-slate-500">Fields of Study</dt>
                <dd className="mt-0.5 font-semibold text-slate-800">
                  {formatListOrUnknown(criteria.fields)}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="font-medium text-slate-500">
                  Eligible Nationalities
                </dt>
                <dd className="mt-0.5 font-semibold text-slate-800">
                  {Array.isArray(criteria.nationalities) && criteria.nationalities.length > 15
                    ? `${criteria.nationalities.length} eligible countries/territories (${criteria.nationalities.slice(0, 8).join(', ')}...)`
                    : formatListOrUnknown(criteria.nationalities)}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {scholarship.sourceUrl ? (
              <a
                href={scholarship.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button variant="outline" size="sm">
                  Visit official site &nearr;
                </Button>
              </a>
            ) : (
              <span className="text-xs text-slate-400">
                Official link unavailable
              </span>
            )}
            {scholarship.attributionUrl && (
              <a
                href={scholarship.attributionUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-medium text-emerald-700 hover:text-emerald-600"
              >
                View source on StudyQA &nearr;
              </a>
            )}
          </div>

          <p className="text-xs text-amber-800">
            Guide only, check the official site for final requirements.
          </p>
        </div>
      </Card>

      {/* Eligibility breakdown vs logged-in profile */}
      <Card className="mt-6">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Your Eligibility Breakdown</CardTitle>
              <CardDescription>
                Deterministic evaluation based on your saved ScholarMatch profile.
              </CardDescription>
            </div>
            {eligMeta && (
              <div className="flex items-center gap-2">
                <Badge variant={eligMeta.variant}>{eligMeta.label}</Badge>
                <Badge variant="primary">{evaluation.score}% match</Badge>
              </div>
            )}
          </div>
        </CardHeader>

        {!isAuthenticated ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
            <p>Sign in and complete your student profile to see your personalized eligibility breakdown.</p>
            <div className="mt-3 flex gap-2">
              <Link to="/login">
                <Button size="sm">Sign in</Button>
              </Link>
              <Link to="/register">
                <Button variant="outline" size="sm">
                  Create account
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <CriteriaBreakdown evaluation={evaluation} />
            <ExplainMatchBox
              scholarship={scholarship}
              evaluation={evaluation}
              profile={profile}
            />
          </div>
        )}
      </Card>
    </div>
  );
}
