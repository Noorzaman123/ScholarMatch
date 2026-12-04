import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  createScholarship,
  deleteScholarship,
  listScholarships,
  updateScholarship,
} from '../api/scholarships.js';
import { useToast } from '../context/ToastContext.jsx';
import { AdminScholarshipForm } from '../components/AdminScholarshipForm.jsx';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Spinner,
} from '../components/ui/index.js';

const STATUS_BADGE = {
  active: 'success',
  unverified: 'warning',
  expired: 'danger',
  removed: 'danger',
  open: 'success',
  upcoming: 'warning',
  closed: 'danger',
};

export function Admin() {
  const [scholarships, setScholarships] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    let active = true;
    listScholarships()
      .then((list) => {
        if (active) setScholarships(list);
      })
      .catch((err) => {
        if (active) toast.error(err.message || 'Failed to load scholarships.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [toast]);

  const handleOpenCreate = () => {
    setEditing(null);
    setShowForm(true);
  };

  const handleOpenEdit = (item) => {
    setEditing(item);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (payload) => {
    setSaving(true);
    try {
      if (editing) {
        const updated = await updateScholarship(editing.id, payload);
        setScholarships((prev) =>
          prev.map((s) => (s.id === editing.id ? updated : s))
        );
        toast.success(`Updated "${updated.title}".`);
      } else {
        const created = await createScholarship(payload);
        setScholarships((prev) => [created, ...prev]);
        toast.success(`Created "${created.title}".`);
      }
      setShowForm(false);
      setEditing(null);
    } catch (err) {
      toast.error(err.message || 'Could not save scholarship.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item) => {
    try {
      await deleteScholarship(item.id);
      setScholarships((prev) => prev.filter((s) => s.id !== item.id));
      if (editing?.id === item.id) {
        setEditing(null);
        setShowForm(false);
      }
      toast.info(`Deleted "${item.title}".`);
    } catch (err) {
      toast.error(err.message || 'Could not delete scholarship.');
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Admin Scholarship Manager
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Add, edit, or delete scholarship records and eligibility criteria stored in MongoDB.
          </p>
        </div>

        <Button onClick={handleOpenCreate}>
          {showForm && !editing ? 'Adding New...' : '+ Add Scholarship'}
        </Button>
      </div>

      {showForm && (
        <div className="mt-6">
          <AdminScholarshipForm
            initialScholarship={editing}
            saving={saving}
            onSubmit={handleSubmit}
            onCancel={() => {
              setShowForm(false);
              setEditing(null);
            }}
          />
        </div>
      )}

      <Card className="mt-6 overflow-hidden" padding={false}>
        {loading ? (
          <div className="flex justify-center py-12">
            <Spinner size="lg" label="Loading scholarships..." />
          </div>
        ) : scholarships.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No scholarships in catalog"
              description="Create your first scholarship using the button above."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Scholarship</th>
                  <th className="px-4 py-3">Country</th>
                  <th className="px-4 py-3">Levels</th>
                  <th className="px-4 py-3">Deadline</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {scholarships.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <Link
                        to={`/scholarships/${item.id}`}
                        className="font-medium text-slate-900 hover:text-emerald-700"
                      >
                        {item.title}
                      </Link>
                      <p className="text-xs text-slate-500">{item.provider || 'Not stated'}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{item.country || 'Not stated'}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {item.levels?.length ? item.levels.join(', ') : 'Not stated'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {item.deadline || 'Not stated'}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={STATUS_BADGE[item.status] || 'neutral'}>
                        {item.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenEdit(item)}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => handleDelete(item)}
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
