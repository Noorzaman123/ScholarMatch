import { useId } from 'react';
import { cn } from '../lib/cn.js';

export function LogoMark({ className = 'h-9 w-9' }) {
  const gradId = useId();

  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn('shrink-0', className)}
    >
      <defs>
        <linearGradient
          id={gradId}
          x1="4"
          y1="2"
          x2="36"
          y2="38"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#059669" />
          <stop offset="55%" stopColor="#047857" />
          <stop offset="100%" stopColor="#064E3B" />
        </linearGradient>
      </defs>

      <rect x="2" y="2" width="36" height="36" rx="10" fill={`url(#${gradId})`} />
      <rect
        x="2.5"
        y="2.5"
        width="35"
        height="35"
        rx="9.5"
        stroke="#FFFFFF"
        strokeOpacity="0.18"
      />

      {/* Scholar Mortarboard Diamond */}
      <path d="M20 8.5L31.5 14.2L20 19.9L8.5 14.2L20 8.5Z" fill="#FFFFFF" />

      {/* Open Scholar Crest */}
      <path
        d="M11.8 18.6V23.4C11.8 26.5 15.5 29 20 29.6C24.5 29 28.2 26.5 28.2 23.4V18.6"
        stroke="#A7F3D0"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Integrated Match Verification Checkmark */}
      <path
        d="M16.2 22.9L19.1 25.6L24.5 20.2"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Gold Tassel */}
      <path
        d="M30 15.5V21"
        stroke="#FDE68A"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <circle cx="30" cy="22.4" r="1.35" fill="#FDE68A" />
    </svg>
  );
}

export function Logo({
  markClassName = 'h-9 w-9',
  textClassName = 'text-lg',
  showWordmark = true,
}) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <LogoMark className={markClassName} />
      {showWordmark && (
        <span
          className={cn(
            'font-extrabold tracking-tight text-slate-900',
            textClassName
          )}
        >
          Scholar<span className="text-emerald-700">Match</span>
        </span>
      )}
    </span>
  );
}
