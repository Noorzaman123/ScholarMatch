import { useEffect, useState } from 'react';
import {
  DEGREE_LEVELS,
  EMPTY_PROFILE,
  FIELDS_OF_STUDY,
  FUNDING_TYPES,
  NATIONALITIES,
  TARGET_COUNTRIES,
} from '@shared/constants';
import { validateProfile } from '@shared/validation';
import { getProfile, updateProfile } from '../api/profile.js';
import { useToast } from '../context/ToastContext.jsx';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  MultiSelect,
  Select,
  Spinner,
} from '../components/ui/index.js';

export function Profile() {
  const [form, setForm] = useState(EMPTY_PROFILE);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    let active = true;
    getProfile()
      .then((data) => {
        if (!active) return;
        setForm({
          gpa: data.gpa ?? '',
          degreeLevel: data.degreeLevel ?? '',
          fieldOfStudy: data.fieldOfStudy ?? '',
          targetCountries: Array.isArray(data.targetCountries)
            ? data.targetCountries
            : [],
          nationality: data.nationality ?? '',
          ielts: data.ielts ?? '',
          graduationYear: data.graduationYear ?? '',
          fundingNeeded: Array.isArray(data.fundingNeeded)
            ? data.fundingNeeded
            : data.fundingNeeded
              ? [data.fundingNeeded]
              : [],
        });
      })
      .catch((err) => {
        if (active) toast.error(err.message || 'Failed to load profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [toast]);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const result = validateProfile(form);
    if (!result.valid) {
      setErrors(result.errors);
      toast.error('Please fix the highlighted profile fields.');
      return;
    }

    setSaving(true);
    try {
      const saved = await updateProfile(form);
      setForm({
        gpa: saved.gpa ?? '',
        degreeLevel: saved.degreeLevel ?? '',
        fieldOfStudy: saved.fieldOfStudy ?? '',
        targetCountries: saved.targetCountries ?? [],
        nationality: saved.nationality ?? '',
        ielts: saved.ielts ?? '',
        graduationYear: saved.graduationYear ?? '',
        fundingNeeded: Array.isArray(saved.fundingNeeded)
          ? saved.fundingNeeded
          : saved.fundingNeeded
            ? [saved.fundingNeeded]
            : [],
      });
      setErrors({});
      toast.success('Your academic profile has been saved.');
    } catch (err) {
      if (err.fields) setErrors(err.fields);
      toast.error(err.message || 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Spinner size="lg" label="Loading profile..." />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Student Profile</h1>
          <p className="mt-1 text-sm text-slate-600">
            Provide accurate academic and background details for rule-based scholarship matching.
          </p>
        </div>
        <Badge variant="primary">Saved locally in mock mode</Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Academic &amp; Eligibility Details</CardTitle>
          <CardDescription>
            Fields marked with <span className="text-rose-500">*</span> are required. Leave IELTS blank if you have not taken it yet.
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div className="grid gap-5 sm:grid-cols-2">
            <Input
              label="GPA (4.0 scale)"
              type="number"
              step="0.01"
              min="0"
              max="4"
              placeholder="e.g. 3.65"
              value={form.gpa}
              onChange={(e) => setField('gpa', e.target.value)}
              error={errors.gpa}
              hint="Convert percentage/other scales to 0.0–4.0."
              required
            />

            <Select
              label="Target Degree Level"
              options={DEGREE_LEVELS}
              placeholder="Select degree level"
              value={form.degreeLevel}
              onChange={(e) => setField('degreeLevel', e.target.value)}
              error={errors.degreeLevel}
              required
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Select
              label="Field of Study"
              options={FIELDS_OF_STUDY}
              placeholder="Select field of study"
              value={form.fieldOfStudy}
              onChange={(e) => setField('fieldOfStudy', e.target.value)}
              error={errors.fieldOfStudy}
              required
            />

            <Select
              label="Nationality"
              options={NATIONALITIES}
              placeholder="Select nationality"
              value={form.nationality}
              onChange={(e) => setField('nationality', e.target.value)}
              error={errors.nationality}
              required
            />
          </div>

          <MultiSelect
            label="Target Countries"
            options={TARGET_COUNTRIES}
            value={form.targetCountries}
            onChange={(next) => setField('targetCountries', next)}
            placeholder="Select one or more study destinations..."
            error={errors.targetCountries}
            required
          />

          <div className="grid gap-5 sm:grid-cols-2">
            <Input
              label="IELTS Score (optional)"
              type="number"
              step="0.5"
              min="0"
              max="9"
              placeholder="e.g. 7.0"
              value={form.ielts}
              onChange={(e) => setField('ielts', e.target.value)}
              error={errors.ielts}
              hint="0.0–9.0 in 0.5 steps"
            />

            <Input
              label="Graduation Year"
              type="number"
              min="2000"
              max="2040"
              placeholder="e.g. 2026"
              value={form.graduationYear}
              onChange={(e) => setField('graduationYear', e.target.value)}
              error={errors.graduationYear}
              required
            />
          </div>

          <MultiSelect
            label="Funding Needed"
            options={FUNDING_TYPES}
            value={form.fundingNeeded}
            onChange={(next) => setField('fundingNeeded', next)}
            placeholder="Select one or more funding preferences..."
            error={errors.fundingNeeded}
            required
          />

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setForm(EMPTY_PROFILE);
                setErrors({});
              }}
              disabled={saving}
            >
              Reset Form
            </Button>
            <Button type="submit" loading={saving}>
              Save Profile
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
