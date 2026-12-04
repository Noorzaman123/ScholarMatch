import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { listApplications } from '../api/applications.js';
import { listScholarships } from '../api/scholarships.js';
import { useToast } from '../context/ToastContext.jsx';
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

function getUrgencyBorder(daysLeft) {
  if (daysLeft === null) return 'border-l-slate-300';
  if (daysLeft < 0) return 'border-l-rose-500';
  if (daysLeft <= 7) return 'border-l-amber-500';
  if (daysLeft <= 30) return 'border-l-teal-500';
  return 'border-l-emerald-500';
}

function formatMonthKey(dateStr) {
  const match = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return {
    key: `${match[1]}-${match[2]}`,
    monthLabel: date.toLocaleString('en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }),
    shortMonth: date.toLocaleString('en-US', {
      month: 'short',
      timeZone: 'UTC',
    }),
    day: match[3],
  };
}

export function Deadlines() {
  const [applications, setApplications] = useState([]);
  const [scholarships, setScholarships] = useState([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    let active = true;
    Promise.all([listApplications(), listScholarships()])
      .then(([apps, schs]) => {
        if (!active) return;
        setApplications(apps);
        setScholarships(schs);
      })
      .catch((err) => {
        if (active) toast.error(err.message || 'Failed to load deadlines.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [toast]);

  const items = useMemo(() => {
    const byId = new Map(scholarships.map((s) => [s.id, s]));
    const joined = applications
      .map((app) => {
        const scholarship = byId.get(app.scholarshipId);
        if (!scholarship) return null;
        const daysLeft = getDaysLeftFromDate(scholarship.deadline);
        return {
          application: app,
          scholarship,
          daysLeft,
        };
      })
      .filter(Boolean);

    return joined.sort((a, b) => {
      if (a.scholarship.deadline && b.scholarship.deadline) {
        return a.scholarship.deadline.localeCompare(b.scholarship.deadline);
      }
      if (a.scholarship.deadline && !b.scholarship.deadline) return -1;
      if (!a.scholarship.deadline && b.scholarship.deadline) return 1;
      return a.scholarship.title.localeCompare(b.scholarship.title);
    });
  }, [applications, scholarships]);

  const monthGroups = useMemo(() => {
    const groups = new Map();
    for (const item of items) {
      const parsed = formatMonthKey(item.scholarship.deadline);
      if (!parsed) continue;
      if (!groups.has(parsed.key)) {
        groups.set(parsed.key, {
          monthLabel: parsed.monthLabel,
          entries: [],
        });
      }
      groups.get(parsed.key).entries.push({ ...item, parsed });
    }
    return [...groups.values()];
  }, [items]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Spinner size="lg" label="Loading deadlines..." />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Upcoming Deadlines
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Deadlines for scholarships in your Application Tracker, colour-coded by urgency.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant="danger">Overdue / Today</Badge>
          <Badge variant="warning">&le; 7 days</Badge>
          <Badge variant="primary">&le; 30 days</Badge>
          <Badge variant="success">&gt; 30 days</Badge>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No saved deadlines yet"
            description="Save scholarships or start an application to monitor their deadlines here."
            action={
              <Link to="/scholarships">
                <Button>Browse Scholarships</Button>
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-5">
          {/* Sorted deadline list */}
          <div className="space-y-3 lg:col-span-3">
            <h2 className="text-base font-semibold text-slate-900">
              Sorted by Date ({items.length})
            </h2>
            {items.map(({ application, scholarship, daysLeft }) => (
              <Card
                key={application.id}
                className={`border-l-4 ${getUrgencyBorder(daysLeft)}`}
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <DeadlineChip
                        deadline={scholarship.deadline}
                        daysLeft={daysLeft}
                        mode="urgency"
                      />
                      <Badge variant="neutral">{application.status}</Badge>
                    </div>
                    <h3 className="mt-1.5 text-base font-semibold text-slate-900">
                      <Link
                        to={`/scholarships/${scholarship.id}`}
                        className="hover:text-emerald-700"
                      >
                        {scholarship.title}
                      </Link>
                    </h3>
                    <p className="text-xs text-slate-500">
                      {scholarship.country} ·{' '}
                      {scholarship.deadline || scholarship.deadlineNote}
                    </p>
                  </div>

                  <Link to={`/scholarships/${scholarship.id}`} className="shrink-0">
                    <Button variant="outline" size="sm">
                      Details
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>

          {/* Calendar-style month list */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Calendar Month View</CardTitle>
                <CardDescription>
                  Grouped chronologically by deadline month.
                </CardDescription>
              </CardHeader>

              {monthGroups.length === 0 ? (
                <p className="text-xs text-slate-500">
                  None of your saved scholarships have fixed ISO dates yet.
                </p>
              ) : (
                <div className="space-y-5">
                  {monthGroups.map((group) => (
                    <div key={group.monthLabel}>
                      <h3 className="mb-2 border-b border-slate-100 pb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        {group.monthLabel}
                      </h3>
                      <ul className="space-y-2.5">
                        {group.entries.map(({ application, scholarship, parsed, daysLeft }) => (
                          <li
                            key={application.id}
                            className="flex items-center gap-3"
                          >
                            <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-center">
                              <span className="text-[10px] font-semibold uppercase text-slate-500">
                                {parsed.shortMonth}
                              </span>
                              <span className="text-sm font-bold leading-none text-slate-900">
                                {parsed.day}
                              </span>
                            </div>
                            <div className="min-w-0 flex-1">
                              <Link
                                to={`/scholarships/${scholarship.id}`}
                                className="block truncate text-sm font-medium text-slate-900 hover:text-emerald-700"
                              >
                                {scholarship.title}
                              </Link>
                              <div className="mt-0.5 flex items-center gap-2">
                                <DeadlineChip
                                  deadline={scholarship.deadline}
                                  daysLeft={daysLeft}
                                  mode="urgency"
                                />
                              </div>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
