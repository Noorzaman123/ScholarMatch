import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { cn } from '../lib/cn.js';
import { Badge, Button } from './ui/index.js';
import { Logo } from './Logo.jsx';

function getInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [scrolledPast, setScrolledPast] = useState(false);
  const [topHovered, setTopHovered] = useState(false);
  const menuRef = useRef(null);

  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
    setAccountOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => {
      const passed = (window.scrollY || 0) > 40;
      setScrolledPast(passed);
      if (!passed) setTopHovered(false);
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!accountOpen) return undefined;

    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setAccountOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setAccountOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [accountOpen]);

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    setAccountOpen(false);
    toast.info('You have been signed out.');
    navigate('/');
  };

  const navLinkClass = ({ isActive }) =>
    cn(
      'whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors',
      isActive
        ? 'bg-emerald-50 text-emerald-800'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    );

  const dropdownItemClass = ({ isActive }) =>
    cn(
      'flex items-center justify-between px-3.5 py-2 text-sm transition-colors',
      isActive
        ? 'bg-emerald-50 font-medium text-emerald-800'
        : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
    );

  const closeMenu = () => {
    setMobileOpen(false);
    setAccountOpen(false);
  };

  const isVisible = !scrolledPast || topHovered || mobileOpen || accountOpen;

  return (
    <>
      {/* Top-edge hover trigger to reveal navbar when hidden during scroll */}
      {scrolledPast && !isVisible && (
        <div
          aria-hidden="true"
          onMouseEnter={() => setTopHovered(true)}
          className="fixed top-0 right-0 left-0 z-50 h-5"
        />
      )}

      <header
        onMouseEnter={() => setTopHovered(true)}
        onMouseLeave={() => setTopHovered(false)}
        className={cn(
          'fixed top-0 right-0 left-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur transition-all duration-300 ease-out',
          isVisible
            ? 'translate-y-0 opacity-100 shadow-xs'
            : '-translate-y-full opacity-0 pointer-events-none'
        )}
      >
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            to="/"
            onClick={closeMenu}
            className="flex shrink-0 items-center"
          >
            <Logo markClassName="h-8 w-8" textClassName="text-base" />
          </Link>

        {/* Primary desktop navigation (kept to <= 5 items for visual clarity) */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
          {isAuthenticated ? (
            <>
              <NavLink to="/dashboard" className={navLinkClass}>
                Dashboard
              </NavLink>
              <NavLink to="/scholarships" className={navLinkClass}>
                Scholarships
              </NavLink>
              <NavLink to="/matches" className={navLinkClass}>
                Matches
              </NavLink>
              <NavLink to="/applications" className={navLinkClass}>
                Applications
              </NavLink>
              <NavLink to="/deadlines" className={navLinkClass}>
                Deadlines
              </NavLink>
            </>
          ) : (
            <>
              <NavLink to="/" end className={navLinkClass}>
                Home
              </NavLink>
              <NavLink to="/scholarships" className={navLinkClass}>
                Scholarships
              </NavLink>
            </>
          )}
        </nav>

        {/* Desktop account / auth actions */}
        <div className="hidden shrink-0 items-center gap-3 md:flex">
          {isAuthenticated ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setAccountOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={accountOpen}
                className={cn(
                  'flex items-center gap-2.5 rounded-full border bg-white py-1 pl-1.5 pr-3 text-left transition-colors cursor-pointer',
                  accountOpen
                    ? 'border-emerald-300 ring-2 ring-emerald-100'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                )}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-xs font-semibold text-white">
                  {getInitials(user.name)}
                </span>
                <span className="max-w-[130px] truncate text-sm font-medium text-slate-800">
                  {user.name}
                </span>
                {isAdmin && (
                  <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-800">
                    Admin
                  </span>
                )}
                <svg
                  className={cn(
                    'h-4 w-4 text-slate-400 transition-transform',
                    accountOpen && 'rotate-180 text-slate-600'
                  )}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </button>

              {accountOpen && (
                <div
                  role="menu"
                  aria-label="Account menu"
                  className="absolute right-0 mt-2 w-60 origin-top-right rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg"
                >
                  <div className="border-b border-slate-100 px-3.5 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {user.name}
                      </p>
                      <Badge variant={isAdmin ? 'primary' : 'neutral'}>
                        {user.role}
                      </Badge>
                    </div>
                    {user.email && (
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {user.email}
                      </p>
                    )}
                  </div>

                  <div className="py-1">
                    <NavLink
                      to="/profile"
                      role="menuitem"
                      onClick={() => setAccountOpen(false)}
                      className={dropdownItemClass}
                    >
                      <span>My Profile</span>
                    </NavLink>
                    {isAdmin && (
                      <NavLink
                        to="/admin"
                        role="menuitem"
                        onClick={() => setAccountOpen(false)}
                        className={dropdownItemClass}
                      >
                        <span>Admin Console</span>
                      </NavLink>
                    )}
                  </div>

                  <div className="border-t border-slate-100 pt-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="flex w-full items-center px-3.5 py-2 text-left text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50 cursor-pointer"
                    >
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link to="/login">
                <Button variant="ghost" size="sm">
                  Sign in
                </Button>
              </Link>
              <Link to="/register">
                <Button variant="primary" size="sm">
                  Create account
                </Button>
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          className="inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 md:hidden cursor-pointer"
        >
          {mobileOpen ? (
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          )}
        </button>
      </div>

      {/* Mobile menu drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
          {isAuthenticated ? (
            <div className="space-y-4">
              <div>
                <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Workspace
                </p>
                <nav className="flex flex-col gap-1">
                  <NavLink to="/dashboard" onClick={closeMenu} className={navLinkClass}>
                    Dashboard
                  </NavLink>
                  <NavLink to="/scholarships" onClick={closeMenu} className={navLinkClass}>
                    Scholarships
                  </NavLink>
                  <NavLink to="/matches" onClick={closeMenu} className={navLinkClass}>
                    Matches
                  </NavLink>
                  <NavLink to="/applications" onClick={closeMenu} className={navLinkClass}>
                    Applications
                  </NavLink>
                  <NavLink to="/deadlines" onClick={closeMenu} className={navLinkClass}>
                    Deadlines
                  </NavLink>
                </nav>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Account
                </p>
                <nav className="flex flex-col gap-1">
                  <NavLink to="/profile" onClick={closeMenu} className={navLinkClass}>
                    My Profile
                  </NavLink>
                  {isAdmin && (
                    <NavLink to="/admin" onClick={closeMenu} className={navLinkClass}>
                      Admin Console
                    </NavLink>
                  )}
                </nav>

                <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-xs font-semibold text-white">
                      {getInitials(user.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {user.name}
                      </p>
                      <p className="text-xs text-slate-500">{user.role}</p>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={handleLogout}>
                    Sign out
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <>
              <nav className="flex flex-col gap-1">
                <NavLink to="/" end onClick={closeMenu} className={navLinkClass}>
                  Home
                </NavLink>
                <NavLink to="/scholarships" onClick={closeMenu} className={navLinkClass}>
                  Scholarships
                </NavLink>
              </nav>
              <div className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-3">
                <Link to="/login" onClick={closeMenu}>
                  <Button variant="outline" className="w-full">
                    Sign in
                  </Button>
                </Link>
                <Link to="/register" onClick={closeMenu}>
                  <Button variant="primary" className="w-full">
                    Create account
                  </Button>
                </Link>
              </div>
            </>
          )}
        </div>
      )}
      </header>
    </>
  );
}
