import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { DEGREE_LEVELS } from '@shared/constants';
import { listScholarships } from '../api/scholarships.js';
import { useAuth } from '../context/AuthContext.jsx';
import { DeadlineChip } from '../components/DeadlineChip.jsx';
import { Badge, Button, Card } from '../components/ui/index.js';
import heroIllustration from '../assets/hero-scholar.jpg';

const DEGREE_LABELS = Object.fromEntries(
  DEGREE_LEVELS.map((d) => [d.value, d.label])
);

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Build Your Academic Profile',
    description:
      'Enter your GPA, degree level, nationality, IELTS score, target countries, and multi-select funding preferences once.',
    accent: 'from-indigo-500 to-indigo-600',
  },
  {
    step: '02',
    title: 'Transparent Rule-Based Matches',
    description:
      'Every scholarship is evaluated deterministically—clearly showing Met, Missing, and Unknown criteria with zero hidden guesswork.',
    accent: 'from-teal-500 to-emerald-600',
  },
  {
    step: '03',
    title: 'Track Deadlines & Apply Confidently',
    description:
      'Inspect published official requirements right on each card, read AI plain-language summaries, and manage saved applications.',
    accent: 'from-amber-500 to-orange-500',
  },
];

const HIGHLIGHTS = [
  {
    title: 'Deterministic eligibility engine',
    description:
      'Code checks hard and soft rules consistently so you know exactly why an award fits or what still needs confirmation.',
    tone: 'bg-indigo-50 text-indigo-600',
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z"
      />
    ),
  },
  {
    title: 'Published source requirements',
    description:
      'View verified eligibility rules alongside direct official provider links—never replacing real rules with AI hallucinations.',
    tone: 'bg-teal-50 text-teal-600',
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z"
      />
    ),
  },
  {
    title: 'Deadline urgency tracking',
    description:
      'Filter upcoming intakes, organize application statuses, and stay ahead of closing windows across multiple countries.',
    tone: 'bg-amber-50 text-amber-600',
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    ),
  },
];

function useParallaxScroll() {
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return undefined;
    }

    let rafId = null;
    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        setScrollY(window.scrollY || 0);
        rafId = null;
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return scrollY;
}

function Reveal({ children, className = '', delay = 0 }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-out ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function Home() {
  const { isAuthenticated, user } = useAuth();
  const [scholarships, setScholarships] = useState([]);
  const [loading, setLoading] = useState(true);
  const scrollY = useParallaxScroll();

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
    const countries = new Set(scholarships.map((s) => s.country).filter(Boolean));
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

  const heroDrift = Math.min(scrollY, 600);

  return (
    <div className="overflow-x-hidden">
      {/* Parallax Hero Section */}
      <section className="relative isolate overflow-hidden border-b border-indigo-100/80 bg-gradient-to-br from-slate-50 via-indigo-50/70 to-teal-50/50">
        {/* Background parallax SVG dot-grid + radial glow orbs */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
        >
          <svg
            style={{ transform: `translate3d(0, ${heroDrift * 0.12}px, 0)` }}
            className="absolute inset-0 h-full w-full text-indigo-200/45 will-change-transform"
          >
            <defs>
              <pattern
                id="hero-grid-dots"
                width="28"
                height="28"
                patternUnits="userSpaceOnUse"
              >
                <circle cx="2" cy="2" r="1.3" fill="currentColor" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#hero-grid-dots)" />
          </svg>

          <div
            style={{ transform: `translate3d(0, ${heroDrift * 0.22}px, 0)` }}
            className="absolute -top-28 right-[8%] h-80 w-80 rounded-full bg-indigo-300/35 blur-3xl will-change-transform"
          />
          <div
            style={{ transform: `translate3d(0, ${heroDrift * -0.14}px, 0)` }}
            className="absolute -bottom-24 left-[4%] h-72 w-72 rounded-full bg-teal-300/30 blur-3xl will-change-transform"
          />
          <div
            style={{ transform: `translate3d(0, ${heroDrift * 0.1}px, 0)` }}
            className="absolute top-1/3 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-amber-200/25 blur-3xl will-change-transform"
          />
        </div>

        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
          {/* Hero Copy */}
          <div className="lg:col-span-6">
            <Badge variant="primary" className="mb-4 shadow-xs">
              Transparent International Scholarship Discovery
            </Badge>

            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.12]">
              Find scholarships with{' '}
              <span className="bg-gradient-to-r from-indigo-600 via-indigo-700 to-teal-600 bg-clip-text text-transparent">
                clear, rule-based
              </span>{' '}
              eligibility
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Build your student profile once, check real published requirements side-by-side, and track international deadlines without guesswork.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              {isAuthenticated ? (
                <>
                  <Link to="/dashboard">
                    <Button size="lg" className="shadow-sm">
                      Go to Dashboard
                    </Button>
                  </Link>
                  <Link to="/matches">
                    <Button variant="outline" size="lg">
                      View My Matches
                    </Button>
                  </Link>
                  <Link to="/scholarships">
                    <Button variant="ghost" size="lg">
                      Explore Catalog
                    </Button>
                  </Link>
                </>
              ) : (
                <>
                  <Link to="/register">
                    <Button size="lg" className="shadow-sm">
                      Get Started Free
                    </Button>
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

            {isAuthenticated && user?.name ? (
              <p className="mt-4 text-xs text-slate-500">
                Signed in as{' '}
                <span className="font-semibold text-slate-700">{user.name}</span>.
              </p>
            ) : (
              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Deterministic rules (no guessing)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-indigo-500" />
                  Direct official provider links
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  Free student workspace
                </span>
              </div>
            )}
          </div>

          {/* Hero Parallax Graphic Stage */}
          <div className="relative mx-auto w-full max-w-lg lg:col-span-6 lg:max-w-none">
            <div
              style={{ transform: `translate3d(0, ${heroDrift * -0.05}px, 0)` }}
              className="relative rounded-3xl border border-white/80 bg-white/75 p-3 shadow-xl shadow-indigo-900/10 backdrop-blur-md will-change-transform"
            >
              <img
                src={heroIllustration}
                alt="3D illustration of a globe surrounded by graduation cap, open book, certificate, and compass representing international scholarships"
                className="animate-float-slow aspect-[4/3] w-full rounded-2xl object-cover"
              />
            </div>

            {/* Top-left floating parallax verification chip */}
            <div
              style={{ transform: `translate3d(0, ${heroDrift * -0.14}px, 0)` }}
              className="absolute -top-4 left-2 hidden items-center gap-2.5 rounded-2xl border border-emerald-100 bg-white/95 px-3.5 py-2.5 shadow-lg shadow-slate-900/5 backdrop-blur sm:flex will-change-transform"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
              </span>
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  Rule-Verified Breakdown
                </p>
                <p className="text-[11px] text-slate-500">
                  Met · Missing · Unknown
                </p>
              </div>
            </div>

            {/* Bottom-right floating parallax catalog pulse */}
            <div
              style={{ transform: `translate3d(0, ${heroDrift * -0.11}px, 0)` }}
              className="absolute -bottom-5 right-2 hidden items-center gap-3 rounded-2xl border border-indigo-100 bg-white/95 px-4 py-3 shadow-lg shadow-indigo-900/10 backdrop-blur sm:flex will-change-transform"
            >
              <div className="flex -space-x-1.5">
                <span className="h-3 w-3 rounded-full bg-indigo-600 ring-2 ring-white" />
                <span className="h-3 w-3 rounded-full bg-teal-500 ring-2 ring-white" />
                <span className="h-3 w-3 rounded-full bg-amber-400 ring-2 ring-white" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  {loading
                    ? 'Loading catalog...'
                    : `${stats.total} Scholarships Synced`}
                </p>
                <p className="text-[11px] text-slate-500">
                  {loading
                    ? 'Connecting to Atlas'
                    : `Across ${stats.countries} study destinations`}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Catalog Metrics */}
      {!loading && stats.total > 0 && (
        <section className="relative z-10 mx-auto -mt-6 max-w-6xl px-4 sm:px-6">
          <Reveal>
            <div className="grid gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-md shadow-slate-900/5 sm:grid-cols-3">
              <div className="text-center sm:border-r sm:border-slate-100">
                <p className="text-3xl font-bold text-indigo-600">{stats.total}</p>
                <p className="mt-1 text-sm font-medium text-slate-800">
                  Scholarships in Catalog
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Synced from official sites &amp; StudyQA
                </p>
              </div>
              <div className="text-center sm:border-r sm:border-slate-100">
                <p className="text-3xl font-bold text-teal-600">{stats.countries}</p>
                <p className="mt-1 text-sm font-medium text-slate-800">
                  Study Destinations
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Filterable by country, level &amp; funding
                </p>
              </div>
              <div className="text-center">
                <p className="text-3xl font-bold text-amber-600">
                  {stats.withRequirements}
                </p>
                <p className="mt-1 text-sm font-medium text-slate-800">
                  With Published Rules
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {stats.withDeadlines} with tracked deadlines
                </p>
              </div>
            </div>
          </Reveal>
        </section>
      )}

      {/* How ScholarMatch Works (with secondary parallax backdrop) */}
      <section className="relative overflow-hidden py-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
        >
          <div
            style={{
              transform: `translate3d(0, ${(scrollY - 300) * 0.08}px, 0)`,
            }}
            className="absolute top-8 -left-24 h-64 w-64 rounded-full bg-indigo-100/70 blur-3xl will-change-transform"
          />
          <div
            style={{
              transform: `translate3d(0, ${(scrollY - 300) * -0.07}px, 0)`,
            }}
            className="absolute bottom-4 -right-24 h-64 w-64 rounded-full bg-teal-100/60 blur-3xl will-change-transform"
          />
        </div>

        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Reveal className="mb-10 text-center">
            <Badge variant="neutral" className="mb-2">
              Simple 3-Step Workflow
            </Badge>
            <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              How ScholarMatch Works
            </h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              Built to give honest eligibility clarity—never inventing unstated requirements.
            </p>
          </Reveal>

          <div className="grid gap-6 sm:grid-cols-3">
            {HOW_IT_WORKS.map((item, idx) => (
              <Reveal key={item.step} delay={idx * 90}>
                <Card className="relative h-full overflow-hidden border-slate-200/90 transition-all duration-300 hover:-translate-y-1 hover:shadow-md">
                  <div
                    className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${item.accent}`}
                  />
                  <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold tracking-wider text-slate-700">
                    STEP {item.step}
                  </span>
                  <h3 className="mt-3 text-base font-semibold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </Card>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Scholarships Preview */}
      {featured.length > 0 && (
        <section className="border-y border-slate-200/80 bg-white py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <Reveal className="mb-8 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                  Featured Scholarships
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Real awards currently synced in the live catalog.
                </p>
              </div>
              <Link
                to="/scholarships"
                className="text-sm font-semibold text-indigo-600 hover:text-indigo-800"
              >
                View all {stats.total} scholarships &rarr;
              </Link>
            </Reveal>

            <div className="grid gap-6 md:grid-cols-3">
              {featured.map((item, idx) => (
                <Reveal key={item.id} delay={idx * 90}>
                  <Card className="flex h-full flex-col justify-between gap-4 border-slate-200 transition-all duration-300 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-md">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <DeadlineChip deadline={item.deadline} />
                        {Array.isArray(item.levels) && item.levels.length > 0 && (
                          <Badge variant="neutral">
                            {item.levels
                              .map((lvl) => DEGREE_LABELS[lvl] || lvl)
                              .join(', ')}
                          </Badge>
                        )}
                      </div>
                      <h3 className="mt-3 text-base font-semibold text-slate-900">
                        <Link
                          to={`/scholarships/${item.id}`}
                          className="transition-colors hover:text-indigo-600"
                        >
                          {item.title}
                        </Link>
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        {item.provider || 'Not stated'} ·{' '}
                        {item.country || 'Not stated'}
                      </p>
                      <p className="mt-2.5 line-clamp-3 text-sm text-slate-600">
                        {item.summary ||
                          'Inspect published criteria and official source details.'}
                      </p>
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                      <Link
                        to={`/scholarships/${item.id}`}
                        className="font-semibold text-indigo-600 hover:text-indigo-800"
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
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Value Highlights */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="grid gap-6 sm:grid-cols-3">
          {HIGHLIGHTS.map((item, idx) => (
            <Reveal key={item.title} delay={idx * 80}>
              <Card className="h-full border-slate-200/90">
                <div
                  className={`mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl ${item.tone}`}
                >
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    {item.icon}
                  </svg>
                </div>
                <h2 className="text-base font-semibold text-slate-900">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </Card>
            </Reveal>
          ))}
        </div>

        {/* Gradient Call-to-Action Banner with parallax rings */}
        <Reveal className="mt-14">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-teal-700 px-6 py-10 text-center text-white shadow-lg sm:px-12">
            <div
              aria-hidden="true"
              style={{
                transform: `translate3d(0, ${(scrollY - 900) * 0.06}px, 0)`,
              }}
              className="pointer-events-none absolute -top-16 -right-16 h-64 w-64 rounded-full border border-white/15 will-change-transform"
            />
            <div
              aria-hidden="true"
              style={{
                transform: `translate3d(0, ${(scrollY - 900) * -0.05}px, 0)`,
              }}
              className="pointer-events-none absolute -bottom-20 -left-16 h-72 w-72 rounded-full border border-white/15 will-change-transform"
            />

            <h2 className="relative text-2xl font-bold sm:text-3xl">
              Ready to check which scholarships match your profile?
            </h2>
            <p className="relative mx-auto mt-2 max-w-xl text-sm text-indigo-100 sm:text-base">
              Create your profile in under a minute and get an honest criteria breakdown across every synced scholarship.
            </p>
            <div className="relative mt-6 flex flex-wrap items-center justify-center gap-3">
              {isAuthenticated ? (
                <Link
                  to="/matches"
                  className="inline-flex items-center justify-center rounded-lg bg-white px-5 py-2.5 text-base font-semibold text-indigo-700 shadow-sm transition-colors hover:bg-indigo-50"
                >
                  Open My Matches
                </Link>
              ) : (
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center rounded-lg bg-white px-5 py-2.5 text-base font-semibold text-indigo-700 shadow-sm transition-colors hover:bg-indigo-50"
                >
                  Create Student Account
                </Link>
              )}
              <Link
                to="/scholarships"
                className="inline-flex items-center justify-center rounded-lg border border-white/40 bg-transparent px-5 py-2.5 text-base font-medium text-white transition-colors hover:bg-white/10"
              >
                Browse All Scholarships
              </Link>
            </div>
          </div>
        </Reveal>

        <section className="mt-10 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-center text-sm text-amber-900">
          Eligibility summaries and scholarship records are a{' '}
          <span className="font-semibold">guide only, check the official site</span>{' '}
          before submitting any application.
        </section>
      </section>
    </div>
  );
}
