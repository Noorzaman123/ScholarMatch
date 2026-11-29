import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { USE_MOCK } from '../lib/mockStorage.js';
import { cn } from '../lib/cn.js';
import { Badge, Button } from './ui/index.js';

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    toast.info('You have been signed out.');
    navigate('/');
  };

  const navLinkClass = ({ isActive }) =>
    cn(
      'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
      isActive
        ? 'bg-indigo-50 text-indigo-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    );

  const closeMenu = () => setMobileOpen(false);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            onClick={closeMenu}
            className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
              SM
            </span>
            <span>ScholarMatch</span>
          </Link>
          {USE_MOCK && (
            <Badge variant="warning" className="hidden sm:inline-flex">
              Mock Mode
            </Badge>
          )}
        </div>

        {/* Desktop navigation */}
        <nav className="hidden items-center gap-1 md:flex">
          <NavLink to="/" end className={navLinkClass}>
            Home
          </NavLink>
          <NavLink to="/scholarships" className={navLinkClass}>
            Scholarships
          </NavLink>
          {isAuthenticated && (
            <>
              <NavLink to="/dashboard" className={navLinkClass}>
                Dashboard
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
              <NavLink to="/profile" className={navLinkClass}>
                Profile
              </NavLink>
              {isAdmin && (
                <NavLink to="/admin" className={navLinkClass}>
                  Admin
                </NavLink>
              )}
            </>
          )}
        </nav>

        {/* Desktop auth actions */}
        <div className="hidden items-center gap-3 md:flex">
          {isAuthenticated ? (
            <>
              <div className="flex items-center gap-2 text-sm text-slate-700">
                <span className="font-medium">{user.name}</span>
                <Badge variant={isAdmin ? 'primary' : 'neutral'}>
                  {user.role}
                </Badge>
              </div>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                Sign out
              </Button>
            </>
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
          <nav className="flex flex-col gap-1">
            <NavLink to="/" end onClick={closeMenu} className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/scholarships" onClick={closeMenu} className={navLinkClass}>
              Scholarships
            </NavLink>
            {isAuthenticated ? (
              <>
                <NavLink to="/dashboard" onClick={closeMenu} className={navLinkClass}>
                  Dashboard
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
                <NavLink to="/profile" onClick={closeMenu} className={navLinkClass}>
                  Profile
                </NavLink>
                {isAdmin && (
                  <NavLink to="/admin" onClick={closeMenu} className={navLinkClass}>
                    Admin
                  </NavLink>
                )}
              </>
            ) : null}
          </nav>

          <div className="mt-3 border-t border-slate-100 pt-3">
            {isAuthenticated ? (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm text-slate-700">
                  <span className="font-medium">{user.name}</span>
                  <Badge variant={isAdmin ? 'primary' : 'neutral'}>
                    {user.role}
                  </Badge>
                </div>
                <Button variant="outline" size="sm" onClick={handleLogout}>
                  Sign out
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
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
            )}
          </div>
        </div>
      )}
    </header>
  );
}
