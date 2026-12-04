import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { APPLICATION_STATUSES } from '@shared/constants';
import { rankScholarships } from '@shared/matchEngine';
import { getProfileCompleteness } from '@shared/validation';
import { listApplications } from '../api/applications.js';
import { getProfile } from '../api/profile.js';
import { listScholarships } from '../api/scholarships.js';
import { useAuth } from '../context/AuthContext.jsx';
import { DeadlineChip, getDaysLeftFromDate } from '../components/DeadlineChip.jsx';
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

const STATUS_LABELS = {
  saved: 'Saved',
  in_progress: 'In Progress',
  submitted: 'Submitted',
  accepted: 'Accepted',
  rejected: 'Rejected',
};

const ELIGIBILITY_BADGE = {
  eligible: { label: 'Eligible', variant: 'success' },
  partial: { label: 'Partial', variant: 'warning' },
  not_eligible: { label: 'Not Eligible', variant: 'danger' },
  unknown: { label: 'Unknown', variant: 'neutral' },
};

export function Dashboard() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [applications, setApplications] = useState([]);
  const [scholarships, setScholarships] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([getProfile(), listApplications(), listScholarships()])
      .then(([loadedProfile, apps, schs]) => {
        if (!active) return;
        setProfile(loadedProfile);
        setApplications(apps);
        setScholarships(schs);
      })
      .catch(() => {
        // Keep safe defaults
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const completeness = useMemo(
    () => getProfileCompleteness(profile),
    [profile]
  );

  const scholarshipsById = useMemo(
    () => new Map(scholarships.map((s) => [s.id, s])),
    [scholarships]
  );

  const statusCounts = useMemo(() => {
    const counts = Object.fromEntries(APPLICATION_STATUSES.map((s) => [s, 0]));
    for (const app of applications) {
      if (app.status in counts) counts[app.status] += 1;
    }
    return counts;
  }, [applications]);

  const nextDeadlines = useMemo(() => {
    return applications
      .map((app) => {
        const scholarship = scholarshipsById.get(app.scholarshipId);
        if (!scholarship?.deadline) return null;
        const daysLeft = getDaysLeftFromDate(scholarship.deadline);
        if (daysLeft === null || daysLeft < 0) return null;
        return { application: app, scholarship, daysLeft };
      })
      .filter(Boolean)
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 3);
  }, [applications, scholarshipsById]);

  const topMatches = useMemo(() => {
    return rankScholarships(profile || {}, scholarships)
      .slice(0, 3)
      .map((evaluation) => ({
        evaluation,
        scholarship: scholarshipsById.get(evaluation.scholarshipId),
      }))
      .filter((item) => item.scholarship);
  }, [profile, scholarships, scholarshipsById]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">
              Welcome, {user?.name}
            </h1>
            <Badge variant={user?.role === 'admin' ? 'primary' : 'neutral'}>
              {user?.role}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Overview of your profile readiness, application pipeline, upcoming deadlines, and top matches.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link to="/scholarships">
            <Button variant="outline">Browse Scholarships</Button>
          </Link>
          <Link to="/profile">
            <Button>Update Profile</Button>
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="mt-12 flex justify-center">
          <Spinner size="lg" label="Loading dashboard..." />
        </div>
      ) : (
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          {/* Profile Readiness */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Profile Readiness</CardTitle>
                <Badge variant={completeness === 100 ? 'success' : 'warning'}>
                  {completeness}%
                </Badge>
              </div>
              <CardDescription>
                Keep your academic details current for accurate match scoring.
              </CardDescription>
            </CardHeader>

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-700 transition-all"
                style={{ width: `${completeness}%` }}
              />
            </div>

            <div className="mt-5">
              <Link to="/profile">
                <Button variant="outline" size="sm">
                  {completeness === 100 ? 'Review Profile' : 'Complete Profile'}
                </Button>
              </Link>
            </div>
          </Card>

          {/* Counts per status */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Application Pipeline</CardTitle>
                <Badge variant="primary">{applications.length} total</Badge>
              </div>
              <CardDescription>
                Live breakdown across each application stage.
              </CardDescription>
            </CardHeader>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {APPLICATION_STATUSES.map((status) => (
                <div
                  key={status}
                  className="rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-center"
                >
                  <p className="text-lg font-bold text-slate-900">
                    {statusCounts[status]}
                  </p>
                  <p className="text-[11px] font-medium text-slate-600">
                    {STATUS_LABELS[status]}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-4">
              <Link to="/applications">
                <Button variant="outline" size="sm">
                  Open Tracker
                </Button>
              </Link>
            </div>
          </Card>

          {/* Next 3 Deadlines */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Next 3 Deadlines</CardTitle>
                <Link
                  to="/deadlines"
                  className="text-xs font-medium text-emerald-700 hover:text-emerald-600"
                >
                  View all &rarr;
                </Link>
              </div>
              <CardDescription>
                Soonest upcoming deadlines from your saved applications.
              </CardDescription>
            </CardHeader>

            {nextDeadlines.length === 0 ? (
              <EmptyState
                title="No upcoming saved deadlines"
                description="Save a scholarship with an upcoming deadline to track it here."
                className="py-6"
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {nextDeadlines.map(({ application, scholarship, daysLeft }) => (
                  <li
                    key={application.id}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <Link
                        to={`/scholarships/${scholarship.id}`}
                        className="block truncate text-sm font-medium text-slate-900 hover:text-emerald-700"
                      >
                        {scholarship.title}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {scholarship.deadline} · {scholarship.country}
                      </p>
                    </div>
                    <DeadlineChip
                      deadline={scholarship.deadline}
                      daysLeft={daysLeft}
                      mode="urgency"
                    />
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Top 3 Matches */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Top 3 Matches</CardTitle>
                <Link
                  to="/matches"
                  className="text-xs font-medium text-emerald-700 hover:text-emerald-600"
                >
                  All matches &rarr;
                </Link>
              </div>
              <CardDescription>
                Highest-ranked scholarships based on your current profile.
              </CardDescription>
            </CardHeader>

            {topMatches.length === 0 ? (
              <EmptyState
                title="No matches yet"
                description="No scholarships available to evaluate."
                className="py-6"
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {topMatches.map(({ scholarship, evaluation }) => {
                  const badge =
                    ELIGIBILITY_BADGE[evaluation.eligibility] ||
                    ELIGIBILITY_BADGE.unknown;
                  return (
                    <li
                      key={scholarship.id}
                      className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <Link
                          to={`/scholarships/${scholarship.id}`}
                          className="block truncate text-sm font-medium text-slate-900 hover:text-emerald-700"
                        >
                          {scholarship.title}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {scholarship.country} · {evaluation.score}% match
                        </p>
                      </div>
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
