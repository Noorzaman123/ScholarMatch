import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { DEGREE_LEVELS } from '@shared/constants';
import { listScholarships } from '../api/scholarships.js';
import { useAuth } from '../context/AuthContext.jsx';
import { DeadlineChip } from '../components/DeadlineChip.jsx';
import { Badge, Card } from '../components/ui/index.js';
import heroGraduateImg from '../assets/hero-scholar.jpg';

const DEGREE_LABELS = Object.fromEntries(
  DEGREE_LEVELS.map((d) => [d.value, d.label])
);

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Build Your Academic Profile',
    description:
      'Enter your GPA, degree level, nationality, IELTS score, target countries, and multi-select funding preferences once.',
    accent: 'from-emerald-600 to-emerald-700',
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
    tone: 'bg-emerald-50 text-emerald-700',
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
          : 'opacity-0 translate-y-10 scale-[0.97]'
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

  // Refs for GPU-accelerated 60fps parallax without React re-renders
  const heroBgRef = useRef(null);
  const heroOrbLeftRef = useRef(null);
  const heroOrbRightRef = useRef(null);
  const heroCopyRef = useRef(null);
  const heroCardRef = useRef(null);
  const heroChipTopRef = useRef(null);
  const heroChipBottomRef = useRef(null);

  const statsSectionRef = useRef(null);
  const statCard0Ref = useRef(null);
  const statCard1Ref = useRef(null);
  const statCard2Ref = useRef(null);

  const showcaseSectionRef = useRef(null);
  const showcaseRingARef = useRef(null);
  const showcaseRingBRef = useRef(null);
  const showcaseLeftCardRef = useRef(null);
  const showcaseRightCardRef = useRef(null);

  const stepsSectionRef = useRef(null);
  const stepCard0Ref = useRef(null);
  const stepCard1Ref = useRef(null);
  const stepCard2Ref = useRef(null);

  const ctaSectionRef = useRef(null);
  const ctaRingARef = useRef(null);
  const ctaRingBRef = useRef(null);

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
    let wheelActive = false;
    let targetY = window.scrollY || 0;
    let currentY = targetY;

    const getMaxScroll = () =>
      Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

    const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

    const applyParallax = (sy) => {
      // Hero section opposing depth layers
      const drift = Math.min(sy, 720);
      if (heroBgRef.current) {
        heroBgRef.current.style.transform = `translate3d(0, ${drift * 0.34}px, 0)`;
      }
      if (heroOrbLeftRef.current) {
        heroOrbLeftRef.current.style.transform = `translate3d(${drift * -0.1}px, ${drift * 0.25}px, 0)`;
      }
      if (heroOrbRightRef.current) {
        heroOrbRightRef.current.style.transform = `translate3d(${drift * 0.12}px, ${drift * 0.4}px, 0)`;
      }
      if (heroCopyRef.current) {
        heroCopyRef.current.style.transform = `translate3d(0, ${drift * -0.18}px, 0)`;
        heroCopyRef.current.style.opacity = String(Math.max(0.25, 1 - drift / 760));
      }
      if (heroCardRef.current) {
        const scale = Math.max(0.93, 1 - drift * 0.00012);
        heroCardRef.current.style.transform = `translate3d(0, ${drift * 0.14}px, 0) scale(${scale})`;
      }
      if (heroChipTopRef.current) {
        heroChipTopRef.current.style.transform = `translate3d(${drift * -0.08}px, ${drift * -0.32}px, 0)`;
      }
      if (heroChipBottomRef.current) {
        heroChipBottomRef.current.style.transform = `translate3d(${drift * 0.08}px, ${drift * -0.38}px, 0)`;
      }

      // Separate floating catalog metric cards
      if (statsSectionRef.current) {
        const p = getViewportProgress(statsSectionRef.current);
        if (statCard0Ref.current) {
          statCard0Ref.current.style.transform = `translate3d(0, ${p * -28}px, 0)`;
        }
        if (statCard1Ref.current) {
          statCard1Ref.current.style.transform = `translate3d(0, ${p * -6}px, 0)`;
        }
        if (statCard2Ref.current) {
          statCard2Ref.current.style.transform = `translate3d(0, ${p * 24}px, 0)`;
        }
      }

      // Dark parallax showcase band
      if (showcaseSectionRef.current) {
        const p = getViewportProgress(showcaseSectionRef.current);
        if (showcaseRingARef.current) {
          showcaseRingARef.current.style.transform = `translate3d(${p * 70}px, ${p * -45}px, 0) rotate(${p * 18}deg)`;
        }
        if (showcaseRingBRef.current) {
          showcaseRingBRef.current.style.transform = `translate3d(${p * -60}px, ${p * 55}px, 0) rotate(${p * -15}deg)`;
        }
        if (showcaseLeftCardRef.current) {
          showcaseLeftCardRef.current.style.transform = `translate3d(${-p * 18}px, ${p * -28}px, 0)`;
        }
        if (showcaseRightCardRef.current) {
          showcaseRightCardRef.current.style.transform = `translate3d(${p * 18}px, ${p * 28}px, 0)`;
        }
      }

      // Staggered 3-step cards opposing vertical cascade
      if (stepsSectionRef.current) {
        const p = getViewportProgress(stepsSectionRef.current);
        if (stepCard0Ref.current) {
          stepCard0Ref.current.style.transform = `translate3d(0, ${p * -26}px, 0)`;
        }
        if (stepCard1Ref.current) {
          stepCard1Ref.current.style.transform = `translate3d(0, ${p * 6}px, 0)`;
        }
        if (stepCard2Ref.current) {
          stepCard2Ref.current.style.transform = `translate3d(0, ${p * 32}px, 0)`;
        }
      }

      // Closing CTA parallax rings
      if (ctaSectionRef.current) {
        const p = getViewportProgress(ctaSectionRef.current);
        if (ctaRingARef.current) {
          ctaRingARef.current.style.transform = `translate3d(${p * 45}px, ${p * -35}px, 0)`;
        }
        if (ctaRingBRef.current) {
          ctaRingBRef.current.style.transform = `translate3d(${p * -45}px, ${p * 35}px, 0)`;
        }
      }
    };

    const tick = () => {
      rafId = null;
      const maxScroll = getMaxScroll();

      if (wheelActive) {
        targetY = clamp(targetY, 0, maxScroll);
        const diff = targetY - currentY;
        if (Math.abs(diff) < 0.5) {
          currentY = targetY;
          wheelActive = false;
          window.scrollTo({ top: currentY, behavior: 'auto' });
        } else {
          currentY += diff * 0.12;
          window.scrollTo({ top: currentY, behavior: 'auto' });
        }
      } else {
        const sy = window.scrollY || 0;
        const diff = sy - currentY;
        currentY = Math.abs(diff) < 0.5 ? sy : currentY + diff * 0.18;
      }

      applyParallax(currentY);

      const needMoreFrames =
        wheelActive || Math.abs((window.scrollY || 0) - currentY) >= 0.5;
      if (needMoreFrames) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const scheduleTick = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onWheel = (event) => {
      if (event.ctrlKey || event.metaKey) return;
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      if (event.target?.closest?.('select, textarea, input, [data-native-scroll]')) {
        return;
      }

      event.preventDefault();
      let delta = event.deltaY;
      if (event.deltaMode === 1) delta *= 36;
      else if (event.deltaMode === 2) delta *= window.innerHeight || 800;

      if (!wheelActive) {
        currentY = window.scrollY || 0;
        targetY = currentY;
      }
      targetY = clamp(targetY + delta, 0, getMaxScroll());
      wheelActive = true;
      scheduleTick();
    };

    const cancelWheel = () => {
      wheelActive = false;
      targetY = window.scrollY || 0;
    };

    const onScroll = () => {
      if (!wheelActive) {
        targetY = window.scrollY || 0;
        scheduleTick();
      }
    };

    applyParallax(currentY);
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    window.addEventListener('touchstart', cancelWheel, { passive: true });
    window.addEventListener('pointerdown', cancelWheel, { passive: true });
    window.addEventListener('keydown', cancelWheel, { passive: true });

    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('touchstart', cancelWheel);
      window.removeEventListener('pointerdown', cancelWheel);
      window.removeEventListener('keydown', cancelWheel);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [loading]);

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

  const stepRefs = [stepCard0Ref, stepCard1Ref, stepCard2Ref];

  return (
    <div className="overflow-x-hidden">
      {/* Parallax Hero Section */}
      <section className="relative isolate overflow-hidden border-b border-emerald-100/80 bg-gradient-to-br from-[#F8FAF9] via-emerald-50/75 to-amber-50/45">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
        >
          <svg
            ref={heroBgRef}
            className="absolute inset-0 h-[120%] w-full text-emerald-200/55 will-change-transform"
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
            className="absolute -top-28 right-[6%] h-96 w-96 rounded-full bg-emerald-300/30 blur-3xl will-change-transform"
          />
          <div
            ref={heroOrbLeftRef}
            className="absolute -bottom-24 left-[4%] h-80 w-80 rounded-full bg-amber-200/35 blur-3xl will-change-transform"
          />
        </div>

        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 pt-8 pb-14 sm:px-6 lg:grid-cols-12 lg:pt-10 lg:pb-16">
          {/* Hero Copy */}
          <div ref={heroCopyRef} className="lg:col-span-6 will-change-transform">
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.12]">
              Find scholarships with{' '}
              <span className="bg-gradient-to-r from-emerald-700 via-teal-700 to-amber-600 bg-clip-text text-transparent">
                clear, rule-based
              </span>{' '}
              eligibility
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Build your academic profile once, inspect real published requirements side-by-side, and track international deadlines with complete clarity.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              {isAuthenticated ? (
                <>
                  <Link
                    to="/matches"
                    className="group inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-emerald-800 px-6 py-3 text-base font-semibold text-white shadow-lg shadow-emerald-700/25 transition-all duration-200 hover:-translate-y-0.5 hover:from-emerald-800 hover:to-emerald-900 hover:shadow-xl hover:shadow-emerald-700/30 active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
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
                    className="group inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-emerald-800 px-6 py-3 text-base font-semibold text-white shadow-lg shadow-emerald-700/25 transition-all duration-200 hover:-translate-y-0.5 hover:from-emerald-800 hover:to-emerald-900 hover:shadow-xl hover:shadow-emerald-700/30 active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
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
              <>
                <p className="mt-4 text-xs text-slate-600">
                  Already have an account?{' '}
                  <Link
                    to="/login"
                    className="font-semibold text-emerald-700 hover:text-emerald-900 hover:underline"
                  >
                    Sign in &rarr;
                  </Link>
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    Deterministic rules (no guessing)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-600" />
                    Direct official provider links
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    Free student workspace
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Hero Parallax Graduate Graphic Stage (unboxed) */}
          <div className="relative mx-auto w-full max-w-lg lg:col-span-6 lg:max-w-none">
            <div
              ref={heroCardRef}
              className="relative flex items-center justify-center will-change-transform"
            >
              <img
                src={heroGraduateImg}
                alt="Illustration of a smiling university graduate in graduation cap and gown holding a rolled degree certificate"
                className="animate-float-slow aspect-[4/3] w-full object-contain [mask-image:radial-gradient(ellipse_74%_76%_at_50%_46%,black_52%,transparent_91%)] [-webkit-mask-image:radial-gradient(ellipse_74%_76%_at_50%_46%,black_52%,transparent_91%)]"
              />
            </div>

            {/* Top-left opposing parallax verification badge */}
            <div
              ref={heroChipTopRef}
              className="absolute -top-4 left-2 hidden items-center gap-2.5 rounded-2xl border border-emerald-100 bg-white/95 px-3.5 py-2.5 shadow-lg shadow-slate-900/10 backdrop-blur sm:flex will-change-transform"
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

            {/* Bottom-right opposing parallax catalog badge */}
            <div
              ref={heroChipBottomRef}
              className="absolute -bottom-5 right-2 hidden items-center gap-3 rounded-2xl border border-emerald-100 bg-white/95 px-4 py-3 shadow-lg shadow-emerald-900/10 backdrop-blur sm:flex will-change-transform"
            >
              <div className="flex -space-x-1.5">
                <span className="h-3 w-3 rounded-full bg-emerald-700 ring-2 ring-white" />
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

      {/* Separate Floating Catalog Metric Cards */}
      {!loading && stats.total > 0 && (
        <section
          ref={statsSectionRef}
          className="relative z-10 mx-auto -mt-8 max-w-6xl px-4 sm:px-6"
        >
          <div className="grid gap-5 sm:grid-cols-3">
            <div ref={statCard0Ref} className="will-change-transform">
              <Reveal delay={0}>
                <div className="rounded-2xl border border-emerald-100/90 bg-white/95 p-6 text-center shadow-lg shadow-emerald-950/5 backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:shadow-xl">
                  <p className="text-3xl font-bold text-emerald-700">{stats.total}</p>
                  <p className="mt-1.5 text-sm font-semibold text-slate-800">
                    Scholarships in Catalog
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Synced from official sites &amp; StudyQA
                  </p>
                </div>
              </Reveal>
            </div>

            <div ref={statCard1Ref} className="will-change-transform">
              <Reveal delay={90}>
                <div className="rounded-2xl border border-teal-100/90 bg-white/95 p-6 text-center shadow-lg shadow-emerald-950/5 backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:shadow-xl">
                  <p className="text-3xl font-bold text-teal-600">{stats.countries}</p>
                  <p className="mt-1.5 text-sm font-semibold text-slate-800">
                    Study Destinations
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Filterable by country, level &amp; funding
                  </p>
                </div>
              </Reveal>
            </div>

            <div ref={statCard2Ref} className="will-change-transform">
              <Reveal delay={180}>
                <div className="rounded-2xl border border-amber-100/90 bg-white/95 p-6 text-center shadow-lg shadow-emerald-950/5 backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:shadow-xl">
                  <p className="text-3xl font-bold text-amber-600">
                    {stats.withRequirements}
                  </p>
                  <p className="mt-1.5 text-sm font-semibold text-slate-800">
                    With Published Rules
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {stats.withDeadlines} with tracked deadlines
                  </p>
                </div>
              </Reveal>
            </div>
          </div>
        </section>
      )}

      {/* Full-Bleed Dark Parallax Depth Showcase Band */}
      <section
        ref={showcaseSectionRef}
        className="relative isolate mt-16 overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-900 py-20 text-white"
      >
        {/* Opposing geometric orbital parallax rings */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
        >
          <div
            ref={showcaseRingARef}
            className="absolute -top-24 -left-24 h-96 w-96 rounded-full border border-emerald-500/20 bg-emerald-600/10 blur-xs will-change-transform"
          />
          <div
            ref={showcaseRingBRef}
            className="absolute -bottom-28 -right-20 h-[28rem] w-[28rem] rounded-full border border-teal-300/20 bg-teal-400/10 blur-xs will-change-transform"
          />
        </div>

        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <Reveal>
              <span className="inline-block rounded-full border border-teal-300/30 bg-teal-400/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-teal-200">
                Zero Guesswork Matching
              </span>
              <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-4xl">
                Every criterion separated cleanly into Met, Missing, and Unknown
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-emerald-100/90 sm:text-base">
                Unlike generic scholarship aggregators that hide criteria or guess scores, ScholarMatch checks your exact GPA, IELTS, degree, nationality, and funding preferences deterministically—and links straight to the official announcement.
              </p>
            </Reveal>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
            <div
              ref={showcaseLeftCardRef}
              className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-md will-change-transform"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                Verified Rules
              </p>
              <p className="mt-2 text-lg font-bold text-white">
                Transparent Eligibility
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-emerald-100/80">
                Chevening requirements and StudyQA criteria are shown directly on each card so nothing is buried.
              </p>
            </div>

            <div
              ref={showcaseRightCardRef}
              className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-md sm:mt-8 will-change-transform"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                Multi-Funding Filters
              </p>
              <p className="mt-2 text-lg font-bold text-white">
                Tailored to Your Budget
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-emerald-100/80">
                Select Full, Partial, or Tuition-Only preferences in your profile to rank and filter scholarships automatically.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Staggered Parallax Step Cards ("How ScholarMatch Works") */}
      <section ref={stepsSectionRef} className="relative py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Reveal className="mb-12 text-center">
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
              <div
                key={item.step}
                ref={stepRefs[idx]}
                className="will-change-transform"
              >
                <Reveal delay={idx * 100} className="h-full">
                  <Card className="relative h-full overflow-hidden border-slate-200/90 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-lg">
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
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Scholarships Preview */}
      {featured.length > 0 && (
        <section className="border-y border-slate-200/80 bg-white py-20">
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
                className="text-sm font-semibold text-emerald-700 hover:text-emerald-900"
              >
                View all {stats.total} scholarships &rarr;
              </Link>
            </Reveal>

            <div className="grid gap-6 md:grid-cols-3">
              {featured.map((item, idx) => (
                <Reveal key={item.id} delay={idx * 110}>
                  <Card className="flex h-full flex-col justify-between gap-4 border-slate-200 transition-all duration-300 hover:-translate-y-1.5 hover:border-emerald-200 hover:shadow-lg">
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
                          className="transition-colors hover:text-emerald-700"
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
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Value Highlights & Parallax CTA Banner */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="grid gap-6 sm:grid-cols-3">
          {HIGHLIGHTS.map((item, idx) => (
            <Reveal key={item.title} delay={idx * 90}>
              <Card className="h-full border-slate-200/90 transition-all duration-300 hover:-translate-y-1 hover:shadow-md">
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

        <Reveal className="mt-16">
          <div
            ref={ctaSectionRef}
            className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-700 via-emerald-800 to-teal-700 px-6 py-12 text-center text-white shadow-xl sm:px-12"
          >
            <div
              ref={ctaRingARef}
              aria-hidden="true"
              className="pointer-events-none absolute -top-16 -right-16 h-64 w-64 rounded-full border border-white/20 will-change-transform"
            />
            <div
              ref={ctaRingBRef}
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-20 -left-16 h-72 w-72 rounded-full border border-white/20 will-change-transform"
            />

            <h2 className="relative text-2xl font-bold sm:text-3xl">
              Ready to check which scholarships match your profile?
            </h2>
            <p className="relative mx-auto mt-2 max-w-xl text-sm text-emerald-100 sm:text-base">
              Create your profile in under a minute and get an honest criteria breakdown across every synced scholarship.
            </p>
            <div className="relative mt-6 flex flex-wrap items-center justify-center gap-3">
              {isAuthenticated ? (
                <Link
                  to="/matches"
                  className="inline-flex items-center justify-center rounded-lg bg-white px-5 py-2.5 text-base font-semibold text-emerald-800 shadow-sm transition-colors hover:bg-emerald-50"
                >
                  Open My Matches
                </Link>
              ) : (
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center rounded-lg bg-white px-5 py-2.5 text-base font-semibold text-emerald-800 shadow-sm transition-colors hover:bg-emerald-50"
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
