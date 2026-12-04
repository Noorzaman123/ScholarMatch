import { useState } from 'react';
import { explainMatch } from '../api/ai.js';
import { Button } from './ui/index.js';

export function ExplainMatchBox({ scholarship, evaluation, profile }) {
  const [result, setResult] = useState(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!evaluation) return null;

  const handleToggle = async () => {
    if (result) {
      setOpen((prev) => !prev);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const response = await explainMatch({ scholarship, evaluation, profile });
      setResult(response);
      setOpen(true);
    } catch (err) {
      setError(err.message || 'Unable to generate explanation.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        loading={loading}
        onClick={handleToggle}
        className="text-emerald-700 hover:bg-emerald-50"
      >
        {open ? 'Hide explanation' : 'Explain this match'}
      </Button>

      {error && (
        <p className="text-xs text-rose-600">{error}</p>
      )}

      {open && result && (
        <div className="rounded-lg border border-teal-200 bg-teal-50/60 p-3.5 text-sm text-slate-800">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-teal-900">
              Plain-language match summary
            </span>
          </div>

          <div className="space-y-2 whitespace-pre-line text-xs leading-relaxed text-slate-700">
            {result.explanation}
          </div>

          <p className="mt-2.5 border-t border-teal-200/70 pt-2 text-[11px] text-teal-900/80">
            {result.disclaimer}
          </p>
        </div>
      )}
    </div>
  );
}
