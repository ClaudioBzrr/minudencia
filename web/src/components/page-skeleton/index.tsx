export function PageSkeleton({ label }: { label: string }) {
  return (
    <div className="page-skeleton" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{label}</span>
      <div className="skeleton-head" aria-hidden="true">
        <div className="skeleton skeleton--line skeleton--line-short" />
        <div className="skeleton skeleton--title" />
        <div className="skeleton skeleton--line skeleton--line-medium" />
      </div>
      <div className="skeleton-stack" aria-hidden="true">
        <div className="skeleton skeleton--hero" />
        <div className="skeleton-grid">
          <div className="skeleton-stack">
            <div className="skeleton skeleton--card" />
            <div className="skeleton skeleton--card" />
          </div>
          <div className="skeleton skeleton--card skeleton-aside" />
        </div>
      </div>
    </div>
  );
}

export function RefreshBar({ label }: { label: string }) {
  return (
    <div className="refresh-bar" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
    </div>
  );
}
