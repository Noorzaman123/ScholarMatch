function CriteriaGroup({ title, items, toneClass, bulletSymbol }) {
  if (!items || items.length === 0) return null;

  return (
    <div>
      <p className={`text-xs font-semibold uppercase tracking-wide ${toneClass}`}>
        {title} ({items.length})
      </p>
      <ul className="mt-1.5 space-y-1">
        {items.map((item) => (
          <li
            key={`${item.criterion}-${item.message}`}
            className="flex items-start gap-2 text-xs text-slate-700"
          >
            <span className={`mt-0.5 font-bold ${toneClass}`} aria-hidden="true">
              {bulletSymbol}
            </span>
            <span>{item.message}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CriteriaBreakdown({ evaluation }) {
  if (!evaluation) return null;

  return (
    <div className="grid gap-4 rounded-lg border border-slate-100 bg-slate-50/70 p-4 md:grid-cols-3">
      <CriteriaGroup
        title="Met"
        items={evaluation.met}
        toneClass="text-emerald-700"
        bulletSymbol="✓"
      />
      <CriteriaGroup
        title="Missing"
        items={evaluation.missing}
        toneClass="text-rose-700"
        bulletSymbol="✕"
      />
      <CriteriaGroup
        title="Unknown"
        items={evaluation.unknown}
        toneClass="text-amber-700"
        bulletSymbol="?"
      />
    </div>
  );
}
