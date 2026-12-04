import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { DEGREE_LEVELS } from '@shared/constants';
import { listScholarships } from '../api/scholarships.js';
import { useAuth } from '../context/AuthContext.jsx';
import { DeadlineChip } from '../components/DeadlineChip.jsx';
import { Badge, Card } from '../components/ui/index.js';
import heroGraduateImg from '../assets/cole-keister-SRs7zDrj150-unsplash.jpg';
import featuredGraduateImg from '../assets/Confident Graduate with Diploma.png';

const DEGREE_LABELS = Object.fromEntries(
  DEGREE_LEVELS.map((d) => [d.value, d.label])
);

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Build Your Profile',
    description:
      'Enter your GPA, degree, nationality, IELTS score, countries, and funding preferences once.',
  },
  {
    step: '02',
    title: 'Rule-Based Matching',
    description:
      'Every scholarship is checked transparently into Met, Missing, and Unknown without guesswork.',
  },
  {
    step: '03',
    title: 'Track & Apply',
    description:
      'Read published source requirements, check deadlines, and manage saved applications.',
  },
];

function getViewportProgress(el) {
  if (!el) return 0;
  const rect = el.getBoundingClientRect();
  const vh = window.innerHeight || 800;
  const center = rect.top + rect.height / 2;
  const raw = (vh / 2 - center) / (vh * 0.75);
  return Math.max(-1, Math.min(1, raw));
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
      { threshold: 0.14 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{
        transitionDelay: `${delay}ms`,
        transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className={`transition-all duration-700 ${
        visible
          ? 'opacity-100 translate-y-0 scale-100'
          : 'opacity-0 translate-y-8 scale-[0.97]'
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

  const heroBgRef = useRef(null);
  const heroOrbLeftRef = useRef(null);
  const heroOrbRightRef = useRef(null);
  const heroCopyRef = useRef(null);
  const heroCardRef = useRef(null);
  const heroChipTopRef = useRef(null);
  const heroChipBottomRef = useRef(null);
  const heroWaveBackRef = useRef(null);
  const heroWaveFrontRef = useRef(null);

  const statsSectionRef = useRef(null);
  const statCard0Ref = useRef(null);
  const statCard1Ref = useRef(null);
  const statCard2Ref = useRef(null);

  const stepsSectionRef = useRef(null);
  const stepsRingARef = useRef(null);
  const stepsRingBRef = useRef(null);
  const stepCard0Ref = useRef(null);
  const stepCard1Ref = useRef(null);
  const stepCard2Ref = useRef(null);

  const featuredSectionRef = useRef(null);
  const featImgRef = useRef(null);
  const featCard0Ref = useRef(null);
  const featCard1Ref = useRef(null);
  const featCard2Ref = useRef(null);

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

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return undefined;
    }

    let rafId = null;
    let currentY = window.scrollY || 0;

    const applyParallax = (sy) => {
      const drift = Math.min(sy, 800);
      if (heroBgRef.current) {
        heroBgRef.current.style.transform = `translate3d(0, ${drift * 0.52}px, 0)`;
      }
      if (heroOrbLeftRef.current) {
        heroOrbLeftRef.current.style.transform = `translate3d(${drift * -0.28}px, ${drift * 0.45}px, 0) scale(${1 + drift * 0.0004})`;
      }
      if (heroOrbRightRef.current) {
        heroOrbRightRef.current.style.transform = `translate3d(${drift * 0.28}px, ${drift * 0.65}px, 0) scale(${1 + drift * 0.0004})`;
      }
      if (heroCopyRef.current) {
        heroCopyRef.current.style.transform = `translate3d(0, ${drift * -0.22}px, 0)`;
        heroCopyRef.current.style.opacity = String(Math.max(0.25, 1 - drift / 680));
      }
      if (heroCardRef.current) {
        const scale = Math.max(0.9, 1 - drift * 0.00018);
        heroCardRef.current.style.transform = `translate3d(0, ${drift * 0.14}px, 0) scale(${scale})`;
      }
      if (heroChipTopRef.current) {
        heroChipTopRef.current.style.transform = `translate3d(${drift * -0.14}px, ${drift * -0.36}px, 0)`;
      }
      if (heroChipBottomRef.current) {
        heroChipBottomRef.current.style.transform = `translate3d(${drift * 0.14}px, ${drift * -0.38}px, 0)`;
      }
      if (heroWaveBackRef.current) {
        heroWaveBackRef.current.style.transform = `translate3d(${-drift * 0.16}px, ${drift * 0.05}px, 0)`;
      }
      if (heroWaveFrontRef.current) {
        heroWaveFrontRef.current.style.transform = `translate3d(${drift * 0.14}px, 0, 0)`;
      }

      if (statsSectionRef.current) {
        const p = getViewportProgress(statsSectionRef.current);
        if (statCard0Ref.current) {
          statCard0Ref.current.style.transform = `translate3d(0, ${p * -18}px, 0)`;
        }
        if (statCard1Ref.current) {
          statCard1Ref.current.style.transform = `translate3d(0, ${p * 0}px, 0)`;
        }
        if (statCard2Ref.current) {
          statCard2Ref.current.style.transform = `translate3d(0, ${p * 18}px, 0)`;
        }
      }

      if (stepsSectionRef.current) {
        const p = getViewportProgress(stepsSectionRef.current);
        if (stepsRingARef.current) {
          stepsRingARef.current.style.transform = `translate3d(${p * 130}px, ${p * -85}px, 0) rotate(${p * 32}deg)`;
        }
        if (stepsRingBRef.current) {
          stepsRingBRef.current.style.transform = `translate3d(${p * -120}px, ${p * 90}px, 0) rotate(${p * -28}deg)`;
        }
        if (stepCard0Ref.current) {
          stepCard0Ref.current.style.transform = `translate3d(0, ${p * -20}px, 0)`;
        }
        if (stepCard1Ref.current) {
          stepCard1Ref.current.style.transform = `translate3d(0, ${p * 0}px, 0)`;
        }
        if (stepCard2Ref.current) {
          stepCard2Ref.current.style.transform = `translate3d(0, ${p * 20}px, 0)`;
        }
      }

      if (featuredSectionRef.current) {
        const p = getViewportProgress(featuredSectionRef.current);
        if (featImgRef.current) {
          featImgRef.current.style.transform = `translate3d(0, ${p * -22}px, 0)`;
        }
        if (featCard0Ref.current) {
          featCard0Ref.current.style.transform = `translate3d(${p * -8}px, ${p * 10}px, 0)`;
        }
        if (featCard1Ref.current) {
          featCard1Ref.current.style.transform = `translate3d(${p * -4}px, ${p * 12}px, 0)`;
        }
        if (featCard2Ref.current) {
          featCard2Ref.current.style.transform = `translate3d(${p * 0}px, ${p * 14}px, 0)`;
        }
      }
    };

    const tick = () => {
      rafId = null;
      const sy = window.scrollY || 0;
      const diff = sy - currentY;
      currentY = Math.abs(diff) < 0.5 ? sy : currentY + diff * 0.22;

      applyParallax(currentY);

      if (Math.abs((window.scrollY || 0) - currentY) >= 0.5) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    applyParallax(currentY);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [loading]);

  const stats = useMemo(() => {
    const countries = new Set(scholarships.map((s) => s.country).filter(Boolean));
    const withRequirements = scholarships.filter(
      (s) => Array.isArray(s.otherRequirements) && s.otherRequirements.length > 0
    ).length;
    return {
      total: scholarships.length,
      countries: countries.size,
      withRequirements,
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

  const stepRefs = [stepCard0Ref, stepCard1Ref, stepCard2Ref];
  const featRefs = [featCard0Ref, featCard1Ref, featCard2Ref];

  return (
    <div className="overflow-x-hidden">
      {/* Full-Viewport Hero Section */}
      <section className="relative isolate flex min-h-[calc(100vh-4rem)] items-center overflow-hidden bg-gradient-to-b from-emerald-50/75 to-[#F8FAF9]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
        >
          <svg
            ref={heroBgRef}
            className="absolute inset-0 h-[120%] w-full text-emerald-200/50 will-change-transform"
          >
            <defs>
              <pattern
                id="hero-grid-dots"
                width="28"
                height="28"
                patternUnits="userSpaceOnUse"
              >
                <circle cx="2" cy="2" r="1.4" fill="currentColor" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#hero-grid-dots)" />
          </svg>

          <div
            ref={heroOrbRightRef}
            className="absolute -top-28 right-[6%] h-96 w-96 rounded-full bg-emerald-200/35 blur-3xl will-change-transform"
          />
          <div
            ref={heroOrbLeftRef}
            className="absolute -bottom-24 left-[4%] h-80 w-80 rounded-full bg-emerald-100/50 blur-3xl will-change-transform"
          />
        </div>

        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 pt-8 pb-24 sm:px-6 lg:grid-cols-12 lg:pt-10 lg:pb-28">
          {/* Hero Copy */}
          <div ref={heroCopyRef} className="lg:col-span-6 lg:pb-4 will-change-transform">
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.12]">
              Find scholarships with{' '}
              <span className="text-emerald-700">
                clear, rule-based
              </span>{' '}
              eligibility
            </h1>

            <p className="mt-3 text-base text-slate-600 sm:text-lg">
              Your scholarships, clearly matched.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              {isAuthenticated ? (
                <>
                  <Link
                    to="/matches"
                    className="group inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-base font-semibold text-white shadow-lg shadow-emerald-700/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-emerald-800 hover:shadow-xl active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
                  >
                    <span>View My Matches</span>
                    <svg
                      className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                    </svg>
                  </Link>
                  <Link
                    to="/dashboard"
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300/90 bg-white/90 px-6 py-3 text-base font-semibold text-slate-800 shadow-xs backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:bg-white hover:text-emerald-800 hover:shadow-md active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
                  >
                    <span>Open Dashboard</span>
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="group inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-base font-semibold text-white shadow-lg shadow-emerald-700/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-emerald-800 hover:shadow-xl active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
                  >
                    <span>Get Started Free</span>
                    <svg
                      className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                    </svg>
                  </Link>
                  <Link
                    to="/scholarships"
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300/90 bg-white/90 px-6 py-3 text-base font-semibold text-slate-800 shadow-xs backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:bg-white hover:text-emerald-800 hover:shadow-md active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
                  >
                    <svg
                      className="h-4 w-4 text-emerald-700"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
                    </svg>
                    <span>Browse Scholarships</span>
                  </Link>
                </>
              )}
            </div>

            {isAuthenticated && user?.name ? (
              <p className="mt-4 text-xs text-slate-600">
                Signed in as{' '}
                <span className="font-semibold text-slate-800">{user.name}</span>
                {' · '}
                <Link
                  to="/scholarships"
                  className="font-semibold text-emerald-700 hover:text-emerald-900 hover:underline"
                >
                  Explore full catalog &rarr;
                </Link>
              </p>
            ) : (
              <p className="mt-4 text-xs text-slate-600">
                Already have an account?{' '}
                <Link
                  to="/login"
                  className="font-semibold text-emerald-700 hover:text-emerald-900 hover:underline"
                >
                  Sign in &rarr;
                </Link>
              </p>
            )}
          </div>

          {/* Hero Parallax Graduate Portrait Stage */}
          <div className="relative mx-auto w-full max-w-sm lg:col-span-6 lg:max-w-md">
            {/* Decorative subtle SVG globe motif peeking behind portrait */}
            <svg
              aria-hidden="true"
              viewBox="0 0 240 240"
              fill="none"
              className="pointer-events-none absolute -top-10 -right-10 -z-10 h-64 w-64 text-emerald-200/80"
            >
              <circle cx="120" cy="120" r="108" stroke="currentColor" strokeWidth="1.5" strokeDasharray="6 6" />
              <circle cx="120" cy="120" r="76" stroke="currentColor" strokeWidth="1.2" />
              <ellipse cx="120" cy="120" rx="44" ry="108" stroke="currentColor" strokeWidth="1.2" />
              <line x1="12" y1="120" x2="228" y2="120" stroke="currentColor" strokeWidth="1.2" />
              <line x1="28" y1="72" x2="212" y2="72" stroke="currentColor" strokeWidth="1" />
              <line x1="28" y1="168" x2="212" y2="168" stroke="currentColor" strokeWidth="1" />
            </svg>

            <div
              ref={heroCardRef}
              className="relative overflow-hidden rounded-3xl bg-white p-2 shadow-2xl shadow-emerald-950/15 ring-1 ring-emerald-100 will-change-transform"
            >
              <img
                src={heroGraduateImg}
                alt="Smiling graduate wearing a graduation cap and gown with a green stole"
                className="aspect-[4/4.6] max-h-[62vh] w-full rounded-2xl object-cover object-top"
              />
            </div>

            {/* Top-left floating chip */}
            <div
              ref={heroChipTopRef}
              className="absolute top-6 -left-4 z-20 hidden items-center gap-2 rounded-full border border-emerald-100 bg-white/95 px-3.5 py-2 shadow-lg shadow-slate-900/10 backdrop-blur sm:flex will-change-transform"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
              </span>
              <span className="text-xs font-semibold text-slate-900">
                Rule-Verified Breakdown
              </span>
            </div>

            {/* Bottom-right floating chip */}
            <div
              ref={heroChipBottomRef}
              className="absolute bottom-6 -right-4 z-20 hidden items-center gap-2 rounded-full border border-emerald-100 bg-white/95 px-4 py-2 shadow-lg shadow-emerald-900/10 backdrop-blur sm:flex will-change-transform"
            >
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-700" />
              <span className="text-xs font-semibold text-slate-900">
                {loading ? 'Loading catalog...' : `${stats.total} Scholarships Synced`}
              </span>
            </div>
          </div>
        </div>

        {/* Parallax Wavy Divider beneath Hero & Graduate */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 -bottom-px left-0 z-10 h-16 overflow-hidden sm:h-24"
        >
          <svg
            ref={heroWaveBackRef}
            viewBox="0 0 1440 120"
            preserveAspectRatio="none"
            className="absolute bottom-0 -left-[15%] h-full w-[130%] fill-emerald-100/75 will-change-transform"
          >
            <path d="M0,48 C180,104 360,4 540,54 C720,104 900,8 1080,54 C1260,100 1350,36 1440,56 L1440,120 L0,120 Z" />
          </svg>
          <svg
            ref={heroWaveFrontRef}
            viewBox="0 0 1440 120"
            preserveAspectRatio="none"
            className="absolute bottom-0 -left-[15%] h-full w-[130%] fill-[#F8FAF9] will-change-transform"
          >
            <path d="M0,72 C200,16 380,108 580,62 C780,16 960,106 1160,64 C1300,34 1380,68 1440,78 L1440,120 L0,120 Z" />
          </svg>
        </div>
      </section>

      {/* 3 Separate Floating Catalog Metric Cards */}
      {!loading && stats.total > 0 && (
        <section
          ref={statsSectionRef}
          className="relative z-10 mx-auto max-w-6xl px-4 py-10 sm:px-6"
        >
          <div className="grid gap-5 sm:grid-cols-3">
            <div ref={statCard0Ref} className="will-change-transform">
              <Reveal delay={0}>
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-lg shadow-emerald-950/5 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl">
                  <p className="text-3xl font-bold text-emerald-700">{stats.total}</p>
                  <p className="mt-1.5 text-sm font-semibold text-slate-800">
                    Scholarships in Catalog
                  </p>
                </div>
              </Reveal>
            </div>

            <div ref={statCard1Ref} className="will-change-transform">
              <Reveal delay={90}>
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-lg shadow-emerald-950/5 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl">
                  <p className="text-3xl font-bold text-emerald-700">{stats.countries}</p>
                  <p className="mt-1.5 text-sm font-semibold text-slate-800">
                    Study Destinations
                  </p>
                </div>
              </Reveal>
            </div>

            <div ref={statCard2Ref} className="will-change-transform">
              <Reveal delay={180}>
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-lg shadow-emerald-950/5 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl">
                  <p className="text-3xl font-bold text-emerald-700">
                    {stats.withRequirements}
                  </p>
                  <p className="mt-1.5 text-sm font-semibold text-slate-800">
                    With Published Rules
                  </p>
                </div>
              </Reveal>
            </div>
          </div>
        </section>
      )}

      {/* How ScholarMatch Works — Compact Parallax Showcase Band */}
      <section
        ref={stepsSectionRef}
        className="relative isolate mt-6 overflow-hidden bg-emerald-950 py-20 text-white"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
        >
          <div
            ref={stepsRingARef}
            className="absolute -top-24 -left-24 h-96 w-96 rounded-full border border-emerald-500/20 bg-emerald-800/15 will-change-transform"
          />
          <div
            ref={stepsRingBRef}
            className="absolute -bottom-28 -right-20 h-[26rem] w-[26rem] rounded-full border border-emerald-400/20 bg-emerald-700/15 will-change-transform"
          />
        </div>

        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Reveal className="mb-10 text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              How ScholarMatch Works
            </h2>
            <p className="mt-2 text-sm text-emerald-100/80">
              Honest rule-based checks without guessing hidden criteria.
            </p>
          </Reveal>

          <div className="grid gap-5 sm:grid-cols-3">
            {HOW_IT_WORKS.map((item, idx) => (
              <div
                key={item.step}
                ref={stepRefs[idx]}
                className="will-change-transform"
              >
                <Reveal delay={idx * 90} className="h-full">
                  <div className="h-full rounded-2xl border border-emerald-800/70 bg-emerald-900/50 p-6 backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:bg-emerald-900/70">
                    <span className="text-xs font-bold tracking-wider text-emerald-300">
                      STEP {item.step}
                    </span>
                    <h3 className="mt-2 text-base font-semibold text-white">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-emerald-100/85">
                      {item.description}
                    </p>
                  </div>
                </Reveal>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Scholarships Preview */}
      {featured.length > 0 && (
        <section
          ref={featuredSectionRef}
          className="mx-auto max-w-6xl px-4 py-16 sm:px-6"
        >
          <div className="grid items-center gap-10 lg:grid-cols-12">
            {/* Left Side: Confident Graduate Cutout */}
            <div className="relative mx-auto flex w-full max-w-sm items-end justify-center lg:col-span-5 lg:max-w-none">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-6 bottom-4 top-10 -z-10 rounded-full bg-emerald-100/75 blur-2xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-2 h-72 w-72 rounded-full border border-emerald-200/80 sm:h-80 sm:w-80 -z-10"
              />
              <div ref={featImgRef} className="relative will-change-transform">
                <Reveal>
                  <img
                    src={featuredGraduateImg}
                    alt="Confident graduate in emerald and black gown holding a diploma"
                    className="max-h-[460px] w-auto object-contain drop-shadow-[0_18px_32px_rgba(6,78,59,0.16)]"
                  />
                </Reveal>
              </div>
            </div>

            {/* Right Side: Featured Scholarships List */}
            <div className="lg:col-span-7">
              <Reveal className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">
                    Featured Scholarships
                  </h2>
                </div>
                <Link
                  to="/scholarships"
                  className="text-sm font-semibold text-emerald-700 hover:text-emerald-900"
                >
                  View all {stats.total} scholarships &rarr;
                </Link>
              </Reveal>

              <div className="space-y-4">
                {featured.map((item, idx) => (
                  <div
                    key={item.id}
                    ref={featRefs[idx]}
                    className="will-change-transform"
                  >
                    <Reveal delay={idx * 90}>
                      <Card className="flex flex-col justify-between gap-3 border-slate-200 transition-all duration-300 hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-lg sm:flex-row sm:items-center">
                        <div className="min-w-0 flex-1">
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
                          <h3 className="mt-2.5 text-base font-semibold text-slate-900">
                            <Link
                              to={`/scholarships/${item.id}`}
                              className="transition-colors hover:text-emerald-700"
                            >
                              {item.title}
                            </Link>
                          </h3>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {item.provider || 'Not stated'} · {item.country || 'Not stated'}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-4 border-t border-slate-100 pt-3 text-xs sm:border-t-0 sm:pt-0">
                          <Link
                            to={`/scholarships/${item.id}`}
                            className="font-semibold text-emerald-700 hover:text-emerald-900"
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
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Disclaimer */}
      <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-center text-sm text-amber-900">
          Eligibility summaries and scholarship records are a{' '}
          <span className="font-semibold">guide only, check the official site</span>{' '}
          before submitting any application.
        </div>
      </section>
    </div>
  );
}
