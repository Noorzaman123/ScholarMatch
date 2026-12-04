import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DEGREE_LEVELS } from '@shared/constants';
import { listScholarships } from '../api/scholarships.js';
import { useAuth } from '../context/AuthContext.jsx';
import { DeadlineChip } from '../components/DeadlineChip.jsx';
import { Badge, Button, Card } from '../components/ui/index.js';

const DEGREE_LABELS = Object.fromEntries(
  DEGREE_LEVELS.map((d) => [d.value, d.label])
);

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Build Your Academic Profile',
    description:
      'Enter your GPA, target degree, nationality, IELTS score, target countries, and multiple funding preferences in one place.',
  },
  {
    step: '02',
    title: 'See Honest Rule-Based Matches',
    description:
      'Every scholarship is checked transparently against published requirements—clearly separating Met, Missing, and Unknown without guesswork.',
  },
  {
    step: '03',
    title: 'Track Applications & Deadlines',
    description:
      'Bookmark promising scholarships, keep application notes organized, monitor upcoming deadlines, and inspect AI plain-language summaries.',
  },
];

const HIGHLIGHTS = [
  {
    title: 'Deterministic eligibility checks',
    description:
      'Code evaluates hard and soft criteria consistently so you know exactly why an award matches or what still needs checking.',
  },
  {
    title: 'Published source requirements',
    description:
      'Inspect extracted eligibility bullets alongside direct links to the official scholarship provider before applying.',
  },
  {
    title: 'Built-in deadline clarity',
    description:
      'Filter open opportunities, track urgency badges across saved awards, and never miss an upcoming intake window.',
  },
];

export function Home() {
  const { isAuthenticated, user } = useAuth();
  const [scholarships, setScholarships] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    listScholarships()
      .then((items) => {
        if (active) setScholarships(items);
      })
      .catch(() => {
        if (active) setScholarships([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    const countries = new Set(
      scholarships.map((s) => s.country).filter(Boolean)
    );
    const withRequirements = scholarships.filter(
      (s) => Array.isArray(s.otherRequirements) && s.otherRequirements.length > 0
    ).length;
    const withDeadlines = scholarships.filter((s) => Boolean(s.deadline)).length;

    return {
      total: scholarships.length,
      countries: countries.size,
      withRequirements,
      withDeadlines,
    };
  }, [scholarships]);

  const featured = useMemo(() => {
    if (scholarships.length === 0) return [];
    const chevening = scholarships.find((s) =>
      String(s.title || '').toLowerCase().includes('chevening')
    );
    const others = scholarships.filter((s) => s.id !== chevening?.id);
    return [chevening, ...others].filter(Boolean).slice(0, 3);
  }, [scholarships]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      {/* Hero section */}
      <section className="mx-auto max-w-3xl text-center">
        <Badge variant="primary" className="mb-4">
          International Scholarship Discovery
        </Badge>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
          Find scholarships with clear, rule-based eligibility
        </h1>
        <p className="mt-4 text-base text-slate-600 sm:text-lg">
          Compare your academic profile against real international scholarships, see exact published requirements, and track every deadline in one workspace.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {isAuthenticated ? (
            <>
              <Link to="/dashboard">
                <Button size="lg">Go to Dashboard</Button>
              </Link>
              <Link to="/matches">
                <Button variant="outline" size="lg">
                  View My Matches
                </Button>
              </Link>
              <Link to="/scholarships">
                <Button variant="ghost" size="lg">
                  Explore Scholarships
                </Button>
              </Link>
            </>
          ) : (
            <>
              <Link to="/register">
                <Button size="lg">Get Started Free</Button>
              </Link>
              <Link to="/scholarships">
                <Button variant="outline" size="lg">
                  Browse Scholarships
                </Button>
              </Link>
              <Link to="/login">
                <Button variant="ghost" size="lg">
                  Sign in
                </Button>
              </Link>
            </>
          )}
        </div>

        {isAuthenticated && user?.name && (
          <p className="mt-4 text-xs text-slate-500">
            Signed in as <span className="font-medium text-slate-700">{user.name}</span>.
          </p>
        )}
      </section>

      {/* Live catalog metrics */}
      {!loading && stats.total > 0 && (
        <section className="mt-12 grid gap-4 sm:grid-cols-3">
          <Card className="text-center">
            <p className="text-3xl font-bold text-indigo-600">{stats.total}</p>
            <p className="mt-1 text-sm font-medium text-slate-700">
              Scholarships in Catalog
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Synced from official pages &amp; open feeds
            </p>
          </Card>
          <Card className="text-center">
            <p className="text-3xl font-bold text-indigo-600">{stats.countries}</p>
            <p className="mt-1 text-sm font-medium text-slate-700">
              Study Destinations
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Filterable by country, degree &amp; funding
            </p>
          </Card>
          <Card className="text-center">
            <p className="text-3xl font-bold text-indigo-600">
              {stats.withRequirements}
            </p>
            <p className="mt-1 text-sm font-medium text-slate-700">
              With Published Rules
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {stats.withDeadlines} with tracked deadlines
            </p>
          </Card>
        </section>
      )}

      {/* How it works */}
      <section className="mt-14">
        <div className="mb-6 text-center">
          <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
            How ScholarMatch Works
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Built to give transparent answers—never guessing hidden criteria.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-3">
          {HOW_IT_WORKS.map((item) => (
            <Card key={item.step} className="flex flex-col gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                Step {item.step}
              </span>
              <h3 className="text-base font-semibold text-slate-900">
                {item.title}
              </h3>
              <p className="text-sm leading-relaxed text-slate-600">
                {item.description}
              </p>
            </Card>
          ))}
        </div>
      </section>

      {/* Featured scholarships preview */}
      {featured.length > 0 && (
        <section className="mt-14">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                Featured Scholarships
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Live examples from the current catalog.
              </p>
            </div>
            <Link
              to="/scholarships"
              className="text-sm font-medium text-indigo-600 hover:text-indigo-800"
            >
              View all {stats.total} scholarships &rarr;
            </Link>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {featured.map((item) => (
              <Card key={item.id} className="flex flex-col justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <DeadlineChip deadline={item.deadline} />
                    {Array.isArray(item.levels) && item.levels.length > 0 && (
                      <Badge variant="neutral">
                        {item.levels.map((lvl) => DEGREE_LABELS[lvl] || lvl).join(', ')}
                      </Badge>
                    )}
                  </div>
                  <h3 className="mt-3 text-base font-semibold text-slate-900">
                    <Link
                      to={`/scholarships/${item.id}`}
                      className="hover:text-indigo-600 transition-colors"
                    >
                      {item.title}
                    </Link>
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {item.provider || 'Not stated'} · {item.country || 'Not stated'}
                  </p>
                  <p className="mt-2 line-clamp-3 text-sm text-slate-600">
                    {item.summary || 'View full scholarship details and official source.'}
                  </p>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                  <Link
                    to={`/scholarships/${item.id}`}
                    className="font-medium text-indigo-600 hover:text-indigo-800"
                  >
                    Inspect criteria &rarr;
                  </Link>
                  {item.sourceUrl && (
                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-slate-500 hover:text-slate-800"
                    >
                      Official site &nearr;
                    </a>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Value highlights */}
      <section className="mt-14 grid gap-6 sm:grid-cols-3">
        {HIGHLIGHTS.map((item) => (
          <Card key={item.title} className="flex flex-col justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {item.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {item.description}
              </p>
            </div>
          </Card>
        ))}
      </section>

      <section className="mt-12 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-center text-sm text-amber-900">
        Eligibility summaries and scholarship records are a{' '}
        <span className="font-semibold">guide only, check the official site</span>{' '}
        before submitting any application.
      </section>
    </div>
  );
}
