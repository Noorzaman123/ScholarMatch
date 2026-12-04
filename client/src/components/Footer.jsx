import { Link } from 'react-router-dom';
import { Logo } from './Logo.jsx';

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <Logo markClassName="h-7 w-7" textClassName="text-sm" />
          <p className="mt-1.5 text-xs text-slate-500">
            Disclaimer: Information shown here is a{' '}
            <span className="font-medium text-slate-700">
              guide only, check the official site
            </span>{' '}
            for final eligibility rules, amounts, and deadlines.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-500">
          <Link to="/" className="hover:text-slate-900">
            Home
          </Link>
          <Link to="/dashboard" className="hover:text-slate-900">
            Dashboard
          </Link>
          <Link to="/profile" className="hover:text-slate-900">
            Profile
          </Link>
        </div>
      </div>
    </footer>
  );
}
