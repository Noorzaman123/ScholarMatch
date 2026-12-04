import { useEffect, useState } from 'react';
import {
  DEGREE_LEVELS,
  FIELDS_OF_STUDY,
  FUNDING_TYPES,
  NATIONALITIES,
  TARGET_COUNTRIES,
} from '@shared/constants';
import {
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  MultiSelect,
  Select,
} from './ui/index.js';

const FUNDING_OPTIONS = FUNDING_TYPES.filter((f) => f.value !== 'any');
const FIELD_OPTIONS = ['any', ...FIELDS_OF_STUDY];
const NATIONALITY_OPTIONS = ['all', ...NATIONALITIES];
const API_STATUSES = ['active', 'unverified', 'expired'];
const STATUS_OPTIONS = API_STATUSES.map((s) => ({
  value: s,
  label: s.charAt(0).toUpperCase() + s.slice(1),
}));

function toFormState(scholarship) {
  if (!scholarship) {
    return {
      id: '',
      title: '',
      provider: '',
      country: '',
      levels: [],
      fundingType: 'full',
      amount: '',
      currency: '',
      deadline: '',
      deadlineNote: '',
      summary: '',
      eligibilityText: '',
      minGpa: '',
      minIelts: '',
      degreeLevels: [],
      fields: [],
      nationalities: [],
      sourceUrl: '',
      lastVerified: new Date().toISOString().slice(0, 10),
      status: 'active',
    };
  }

  const c = scholarship.criteria || {};
  return {
    id: scholarship.id || '',
    title: scholarship.title || '',
    provider: scholarship.provider || '',
    country: scholarship.country || '',
    levels: Array.isArray(scholarship.levels) ? scholarship.levels : [],
    fundingType: scholarship.fundingType || 'full',
    amount: scholarship.amount ?? '',
    currency: scholarship.currency || '',
    deadline: scholarship.deadline || '',
    deadlineNote: scholarship.deadlineNote || '',
    summary: scholarship.summary || '',
    eligibilityText: scholarship.eligibilityText || '',
    minGpa: c.minGpa ?? '',
    minIelts: c.minIelts ?? '',
    degreeLevels: Array.isArray(c.degreeLevels) ? c.degreeLevels : [],
    fields: Array.isArray(c.fields) ? c.fields : [],
    nationalities: Array.isArray(c.nationalities) ? c.nationalities : [],
    sourceUrl: scholarship.sourceUrl || '',
    lastVerified: scholarship.lastVerified || '',
    status: API_STATUSES.includes(scholarship.status) ? scholarship.status : 'unverified',
  };
}

function toPayload(form) {
  return {
    ...(form.id.trim() ? { id: form.id.trim() } : {}),
    title: form.title.trim(),
    provider: form.provider.trim(),
    country: form.country.trim(),
    levels: form.levels,
    fundingType: form.fundingType,
    amount: form.amount === '' ? null : Number(form.amount),
    currency: form.currency.trim() ? form.currency.trim().toUpperCase() : null,
    deadline: form.deadline.trim() || null,
    deadlineNote: form.deadlineNote.trim(),
    summary: form.summary.trim(),
    eligibilityText: form.eligibilityText.trim(),
    criteria: {
      minGpa: form.minGpa === '' ? null : Number(form.minGpa),
      minIelts: form.minIelts === '' ? null : Number(form.minIelts),
      degreeLevels: form.degreeLevels.length > 0 ? form.degreeLevels : null,
      fields: form.fields.length > 0 ? form.fields : null,
      nationalities: form.nationalities.length > 0 ? form.nationalities : null,
    },
    sourceUrl: form.sourceUrl.trim(),
    lastVerified:
      form.lastVerified.trim() || new Date().toISOString().slice(0, 10),
    status: form.status,
  };
}

export function AdminScholarshipForm({
  initialScholarship = null,
  onSubmit,
  onCancel,
  saving = false,
}) {
  const [form, setForm] = useState(() => toFormState(initialScholarship));
  const [errors, setErrors] = useState({});

  useEffect(() => {
    setForm(toFormState(initialScholarship));
    setErrors({});
  }, [initialScholarship]);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!form.title.trim()) nextErrors.title = 'Title is required.';
    if (!form.provider.trim()) nextErrors.provider = 'Provider is required.';
    if (!form.country.trim()) nextErrors.country = 'Country is required.';
    if (!form.sourceUrl.trim() || !/^https?:\/\//i.test(form.sourceUrl.trim())) {
      nextErrors.sourceUrl = 'Valid official source URL (https://...) is required.';
    }
    if (form.levels.length === 0) {
      nextErrors.levels = 'Select at least one degree level.';
    }
    if (form.minGpa !== '' && (Number(form.minGpa) < 0 || Number(form.minGpa) > 4)) {
      nextErrors.minGpa = 'Min GPA must be between 0.0 and 4.0.';
    }
    if (
      form.minIelts !== '' &&
      (Number(form.minIelts) < 0 || Number(form.minIelts) > 9)
    ) {
      nextErrors.minIelts = 'Min IELTS must be between 0.0 and 9.0.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    await onSubmit(toPayload(form));
  };

  const isEditing = Boolean(initialScholarship);

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {isEditing ? `Edit: ${initialScholarship.title}` : 'Add New Scholarship'}
        </CardTitle>
        <CardDescription>
          Leave optional or unknown fields blank so they persist cleanly as <code>null</code>.
        </CardDescription>
      </CardHeader>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Title"
            value={form.title}
            onChange={(e) => setField('title', e.target.value)}
            error={errors.title}
            required
          />
          <Input
            label="ID / Slug (optional)"
            value={form.id}
            disabled={isEditing}
            placeholder="Auto-generated if blank"
            onChange={(e) => setField('id', e.target.value)}
          />
          <Input
            label="Provider"
            value={form.provider}
            onChange={(e) => setField('provider', e.target.value)}
            error={errors.provider}
            required
          />
          <Select
            label="Country"
            options={TARGET_COUNTRIES}
            placeholder="Select country"
            value={form.country}
            onChange={(e) => setField('country', e.target.value)}
            error={errors.country}
            required
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <MultiSelect
            label="Awarded Levels"
            options={DEGREE_LEVELS}
            value={form.levels}
            onChange={(next) => setField('levels', next)}
            error={errors.levels}
            required
          />
          <Select
            label="Funding Type"
            options={FUNDING_OPTIONS}
            placeholder=""
            value={form.fundingType}
            onChange={(e) => setField('fundingType', e.target.value)}
          />
          <Select
            label="Status"
            options={STATUS_OPTIONS}
            placeholder=""
            value={form.status}
            onChange={(e) => setField('status', e.target.value)}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <Input
            label="Amount (blank = null)"
            type="number"
            min="0"
            value={form.amount}
            onChange={(e) => setField('amount', e.target.value)}
          />
          <Input
            label="Currency (blank = null)"
            placeholder="e.g. EUR"
            value={form.currency}
            onChange={(e) => setField('currency', e.target.value)}
          />
          <Input
            label="Deadline (blank = null)"
            type="date"
            value={form.deadline}
            onChange={(e) => setField('deadline', e.target.value)}
          />
          <Input
            label="Last Verified"
            type="date"
            value={form.lastVerified}
            onChange={(e) => setField('lastVerified', e.target.value)}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Deadline Note"
            value={form.deadlineNote}
            onChange={(e) => setField('deadlineNote', e.target.value)}
          />
          <Input
            label="Official Source URL"
            type="url"
            placeholder="https://..."
            value={form.sourceUrl}
            onChange={(e) => setField('sourceUrl', e.target.value)}
            error={errors.sourceUrl}
            required
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Summary
            </label>
            <textarea
              rows={3}
              value={form.summary}
              onChange={(e) => setField('summary', e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-200"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Eligibility Text
            </label>
            <textarea
              rows={3}
              value={form.eligibilityText}
              onChange={(e) => setField('eligibilityText', e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-200"
            />
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">
            Structured Match Criteria (leave blank/empty for null)
          </p>

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Min GPA (blank = null)"
              type="number"
              step="0.01"
              min="0"
              max="4"
              value={form.minGpa}
              onChange={(e) => setField('minGpa', e.target.value)}
              error={errors.minGpa}
            />
            <Input
              label="Min IELTS (blank = null)"
              type="number"
              step="0.5"
              min="0"
              max="9"
              value={form.minIelts}
              onChange={(e) => setField('minIelts', e.target.value)}
              error={errors.minIelts}
            />
            <MultiSelect
              label="Criteria Degree Levels"
              options={DEGREE_LEVELS}
              value={form.degreeLevels}
              onChange={(next) => setField('degreeLevels', next)}
              placeholder="Empty = null (unknown)"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <MultiSelect
              label="Criteria Fields"
              options={FIELD_OPTIONS}
              value={form.fields}
              onChange={(next) => setField('fields', next)}
              placeholder="Empty = null (unknown), or pick 'any'"
            />
            <MultiSelect
              label="Criteria Nationalities"
              options={NATIONALITY_OPTIONS}
              value={form.nationalities}
              onChange={(next) => setField('nationalities', next)}
              placeholder="Empty = null (unknown), or pick 'all'"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          {onCancel && (
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={saving}
            >
              Cancel
            </Button>
          )}
          <Button type="submit" loading={saving}>
            {isEditing ? 'Save Changes' : 'Create Scholarship'}
          </Button>
        </div>
      </form>
    </Card>
  );
}
