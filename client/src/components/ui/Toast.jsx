import { useToast } from '../../context/ToastContext.jsx';
import { cn } from '../../lib/cn.js';

const VARIANT_STYLES = {
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  error: 'border-rose-200 bg-rose-50 text-rose-900',
  warning: 'border-amber-200 bg-amber-50 text-amber-900',
  info: 'border-indigo-200 bg-indigo-50 text-indigo-900',
};

export function ToastContainer() {
  const { toasts, removeToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
    >
      {toasts.map((item) => (
        <div
          key={item.id}
          role="alert"
          className={cn(
            'flex items-start justify-between gap-3 rounded-xl border p-4 shadow-md transition-all',
            VARIANT_STYLES[item.variant] || VARIANT_STYLES.info
          )}
        >
          <div className="text-sm">
            {item.title && <p className="font-semibold">{item.title}</p>}
            {item.message && <p className="mt-0.5 opacity-90">{item.message}</p>}
          </div>
          <button
            type="button"
            onClick={() => removeToast(item.id)}
            aria-label="Dismiss notification"
            className="rounded p-1 text-current opacity-60 hover:opacity-100 cursor-pointer"
          >
            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
            </svg>
          </button>
        </div>
      ))}
    </div>
  );
}
