import { useEffect, useMemo, useState } from 'react';
import { DEGREE_LEVELS, FUNDING_TYPES } from '@shared/constants';
import {
  evaluateScholarship,
  matchesFundingPreference,
  rankScholarships,
} from '@shared/matchEngine';
import { getProfile } from '../api/profile.js';
import { listScholarships } from '../api/scholarships.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { ScholarshipCard } from '../components/ScholarshipCard.jsx';
import {
  Button,
  Card,
  EmptyState,
  Input,
  MultiSelect,
  Select,
  Spinner,
} from '../components/ui/index.js';

const PAGE_SIZE = 6;
const FUNDING_FILTER_OPTIONS = FUNDING_TYPES.filter((f) => f.value !== 'any');

function compareDeadlines(a, b) {
  if (a.deadline && b.deadline) {
    return a.deadline.localeCompare(b.deadline);
  }
  if (a.deadline && !b.deadline) return -1;
  if (!a.deadline && b.deadline) return 1;
  return a.title.localeCompare(b.title);
}

export function Scholarships() {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();

  const [scholarships, setScholarships] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [country, setCountry] = useState('');
  const [level, setLevel] = useState('');
  const [fundingTypes, setFundingTypes] = useState([]);
  const [matchProfileFunding, setMatchProfileFunding] = useState(false);
  const [openOnly, setOpenOnly] = useState(false);
  const [sortBy, setSortBy] = useState('deadline');
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    const requests = [
      listScholarships(),
      isAuthenticated ? getProfile().catch(() => null) : Promise.resolve(null),
    ];

    Promise.all(requests)
      .then(([loadedScholarships, loadedProfile]) => {
        if (!active) return;
        setScholarships(loadedScholarships);
        setProfile(loadedProfile);
      })
      .catch((err) => {
        if (active) {
          const msg = err.message || 'Failed to load scholarships.';
          setError(msg);
          toast.error(msg);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated, toast]);

  useEffect(() => {
    if (!isAuthenticated && sortBy === 'best_match') {
      setSortBy('deadline');
    }
  }, [isAuthenticated, sortBy]);

  const countryOptions = useMemo(() => {
    const unique = [...new Set(scholarships.map((s) => s.country).filter(Boolean))];
    return unique.sort((a, b) => a.localeCompare(b));
  }, [scholarships]);

  const evaluationsById = useMemo(() => {
    if (!isAuthenticated || !profile) return new Map();
    const map = new Map();
    for (const s of scholarships) {
      map.set(s.id, evaluateScholarship(profile, s));
    }
    return map;
  }, [isAuthenticated, profile, scholarships]);

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();

    const filtered = scholarships.filter((item) => {
      if (q) {
        const haystack = [
          item.title,
          item.provider,
          item.country,
          item.summary,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      if (country && item.country !== country) return false;
      if (level && !(item.levels || []).includes(level)) return false;
      if (fundingTypes.length > 0 && !fundingTypes.includes(item.fundingType)) {
        return false;
      }
      if (
        matchProfileFunding &&
        profile?.fundingNeeded?.length > 0 &&
        matchesFundingPreference(profile.fundingNeeded, item.fundingType) === false
      ) {
        return false;
      }
      if (openOnly && item.status !== 'active' && item.status !== 'open') return false;

      return true;
    });

    if (sortBy === 'best_match' && isAuthenticated) {
      const ranked = rankScholarships(profile || {}, filtered);
      const byId = new Map(filtered.map((s) => [s.id, s]));
      return ranked.map((r) => byId.get(r.scholarshipId)).filter(Boolean);
    }

    return [...filtered].sort(compareDeadlines);
  }, [
    scholarships,
    search,
    country,
    level,
    fundingTypes,
    matchProfileFunding,
    openOnly,
    sortBy,
    isAuthenticated,
    profile,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  const pageItems = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredAndSorted.slice(start, start + PAGE_SIZE);
  }, [filteredAndSorted, currentPage]);

  const resetFilters = () => {
    setSearch('');
    setCountry('');
    setLevel('');
    setFundingTypes([]);
    setMatchProfileFunding(false);
    setOpenOnly(false);
    setPage(1);
  };

  const hasFilters = Boolean(
    search ||
      country ||
      level ||
      fundingTypes.length > 0 ||
      matchProfileFunding ||
      openOnly
  );

  const sortOptions = [
    { value: 'deadline', label: 'Deadline (soonest first)' },
    ...(isAuthenticated
      ? [{ value: 'best_match', label: 'Best match (your profile)' }]
      : []),
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Explore Scholarships
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Search and filter international scholarships.{' '}
            {isAuthenticated
              ? 'Your eligibility breakdown is shown on each card.'
              : 'Sign in to sort by best match and check eligibility.'}
          </p>
        </div>

        <p className="text-xs font-medium text-slate-500">
          {filteredAndSorted.length} scholarship
          {filteredAndSorted.length === 1 ? '' : 's'} found
        </p>
      </div>

      <Card className="mt-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Input
              label="Search"
              placeholder="Search title, provider, country..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <Select
            label="Country"
            options={countryOptions}
            placeholder="All countries"
            value={country}
            onChange={(e) => {
              setCountry(e.target.value);
              setPage(1);
            }}
          />

          <Select
            label="Degree level"
            options={DEGREE_LEVELS}
            placeholder="All levels"
            value={level}
            onChange={(e) => {
              setLevel(e.target.value);
              setPage(1);
            }}
          />

          <MultiSelect
            label="Funding type"
            options={FUNDING_FILTER_OPTIONS}
            placeholder="All funding"
            value={fundingTypes}
            onChange={(next) => {
              setFundingTypes(next);
              setPage(1);
            }}
          />
        </div>

        <div className="mt-4 flex flex-col justify-between gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={openOnly}
                onChange={(e) => {
                  setOpenOnly(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>Open applications only</span>
            </label>

            {isAuthenticated && profile?.fundingNeeded?.length > 0 && (
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={matchProfileFunding}
                  onChange={(e) => {
                    setMatchProfileFunding(e.target.checked);
                    setPage(1);
                  }}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                />
                <span>Match my profile funding</span>
              </label>
            )}

            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                Clear filters
              </Button>
            )}
          </div>

          <div className="w-full sm:w-64">
            <Select
              aria-label="Sort scholarships"
              options={sortOptions}
              placeholder=""
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>
      </Card>

      {loading ? (
        <div className="mt-12 flex justify-center">
          <Spinner size="lg" label="Loading scholarships..." />
        </div>
      ) : error ? (
        <div className="mt-8">
          <EmptyState
            title="Could not load scholarships"
            description={error}
          />
        </div>
      ) : pageItems.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title={
              scholarships.length === 0
                ? 'No scholarships found yet'
                : 'No matching scholarships'
            }
            description={
              scholarships.length === 0
                ? 'Run the backend sync to load real scholarships into the database.'
                : 'Try adjusting your search keywords or clearing one or more filters.'
            }
            action={
              hasFilters ? (
                <Button variant="outline" onClick={resetFilters}>
                  Reset filters
                </Button>
              ) : null
            }
          />
        </div>
      ) : (
        <>
          <div className="mt-6 space-y-4">
            {pageItems.map((scholarship) => (
              <ScholarshipCard
                key={scholarship.id}
                scholarship={scholarship}
                evaluation={evaluationsById.get(scholarship.id) || null}
                profile={profile}
              />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
              <p className="text-xs text-slate-500">
                Page {currentPage} of {totalPages}
              </p>

              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                  (pageNum) => (
                    <Button
                      key={pageNum}
                      variant={pageNum === currentPage ? 'primary' : 'outline'}
                      size="sm"
                      onClick={() => setPage(pageNum)}
                    >
                      {pageNum}
                    </Button>
                  )
                )}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
