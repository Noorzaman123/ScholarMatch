import { cn } from '../lib/cn.js';
import logoImg from '../assets/logo.png';

export function LogoMark({ className = 'h-9 w-9' }) {
  return (
    <img
      src={logoImg}
      alt="ScholarMatch logo"
      className={cn('shrink-0 object-contain', className)}
    />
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
