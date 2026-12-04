import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { APPLICATION_STATUSES } from '@shared/constants';
import {
  deleteApplication,
  listApplications,
  updateApplication,
} from '../api/applications.js';
import { listScholarships } from '../api/scholarships.js';
import { useToast } from '../context/ToastContext.jsx';
import { DeadlineChip } from '../components/DeadlineChip.jsx';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Select,
  Spinner,
} from '../components/ui/index.js';

const STATUS_META = {
  saved: { label: 'Saved', variant: 'neutral' },
  in_progress: { label: 'In Progress', variant: 'primary' },
  submitted: { label: 'Submitted', variant: 'warning' },
  accepted: { label: 'Accepted', variant: 'success' },
  rejected: { label: 'Rejected', variant: 'danger' },
};

const STATUS_OPTIONS = APPLICATION_STATUSES.map((s) => ({
  value: s,
  label: STATUS_META[s]?.label || s,
}));

function ApplicationRow({ application, scholarship, onUpdate, onRemove }) {
  const [notes, setNotes] = useState(application.notes || '');
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);

  const notesDirty = notes !== (application.notes || '');

  const handleStatusChange = async (nextStatus) => {
    setSaving(true);
    try {
      await onUpdate(application.id, { status: nextStatus });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNotes = async () => {
    setSaving(true);
    try {
      await onUpdate(application.id, { notes });
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    setRemoving(true);
    try {
      await onRemove(application.id);
    } finally {
      setRemoving(false);
    }
  };

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={STATUS_META[application.status]?.variant || 'neutral'}>
              {STATUS_META[application.status]?.label || application.status}
            </Badge>
            <DeadlineChip deadline={scholarship?.deadline} mode="urgency" />
          </div>
          <h3 className="mt-1.5 text-base font-semibold text-slate-900">
            {scholarship ? (
              <Link
                to={`/scholarships/${scholarship.id}`}
                className="hover:text-emerald-700"
              >
                {scholarship.title}
              </Link>
            ) : (
              <span>Scholarship ({application.scholarshipId})</span>
            )}
          </h3>
          {scholarship && (
            <p className="text-xs text-slate-500">
              {scholarship.provider || 'Not stated'} · {scholarship.country || 'Not stated'}
              {scholarship.deadline ? ` · Deadline: ${scholarship.deadline}` : ''}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 sm:w-52 shrink-0">
          <Select
            aria-label="Application status"
            options={STATUS_OPTIONS}
            placeholder=""
            value={application.status}
            disabled={saving || removing}
            onChange={(e) => handleStatusChange(e.target.value)}
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600">
          Personal notes
        </label>
        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Add referee reminders, required documents, essay status..."
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-200"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
        <span className="text-[11px] text-slate-400">
          Updated {new Date(application.updatedAt).toLocaleDateString()}
        </span>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            loading={saving}
            disabled={!notesDirty || removing}
            onClick={handleSaveNotes}
          >
            Save notes
          </Button>
          <Button
            variant="danger"
            size="sm"
            loading={removing}
            disabled={saving}
            onClick={handleRemove}
          >
            Remove
          </Button>
        </div>
      </div>
    </Card>
  );
}

export function Applications() {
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
        if (active) toast.error(err.message || 'Failed to load applications.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [toast]);

  const scholarshipsById = useMemo(
    () => new Map(scholarships.map((s) => [s.id, s])),
    [scholarships]
  );

  const grouped = useMemo(() => {
    const map = Object.fromEntries(APPLICATION_STATUSES.map((s) => [s, []]));
    for (const app of applications) {
      const bucket = map[app.status] ? app.status : 'saved';
      map[bucket].push(app);
    }
    return map;
  }, [applications]);

  const handleUpdate = async (id, updates) => {
    try {
      const updated = await updateApplication(id, updates);
      setApplications((prev) =>
        prev.map((item) => (item.id === id ? updated : item))
      );
      toast.success('Application updated.');
    } catch (err) {
      toast.error(err.message || 'Could not update application.');
    }
  };

  const handleRemove = async (id) => {
    try {
      await deleteApplication(id);
      setApplications((prev) => prev.filter((item) => item.id !== id));
      toast.info('Application removed from tracker.');
    } catch (err) {
      toast.error(err.message || 'Could not remove application.');
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Spinner size="lg" label="Loading applications..." />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Application Tracker
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track your saved scholarships, update progress status, and keep notes.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {APPLICATION_STATUSES.map((status) => (
            <Badge
              key={status}
              variant={STATUS_META[status]?.variant || 'neutral'}
            >
              {STATUS_META[status]?.label}: {grouped[status].length}
            </Badge>
          ))}
        </div>
      </div>

      {applications.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No tracked applications yet"
            description="Browse scholarships and click Save or Start application to track them here."
            action={
              <Link to="/scholarships">
                <Button>Explore Scholarships</Button>
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          {APPLICATION_STATUSES.map((status) => {
            const items = grouped[status];
            if (items.length === 0) return null;
            return (
              <section key={status}>
                <div className="mb-3 flex items-center gap-2">
                  <h2 className="text-lg font-semibold text-slate-900">
                    {STATUS_META[status]?.label || status}
                  </h2>
                  <Badge variant={STATUS_META[status]?.variant || 'neutral'}>
                    {items.length}
                  </Badge>
                </div>
                <div className="space-y-4">
                  {items.map((app) => (
                    <ApplicationRow
                      key={app.id}
                      application={app}
                      scholarship={scholarshipsById.get(app.scholarshipId)}
                      onUpdate={handleUpdate}
                      onRemove={handleRemove}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
