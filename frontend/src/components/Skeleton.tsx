interface SkeletonProps {
  height?: number;
  width?: string;
}

export function Skeleton({ height = 16, width = "100%" }: SkeletonProps) {
  return (
    <span className="cf-skeleton" style={{ height: `${height}px`, width }} aria-hidden="true" />
  );
}

export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading content">
      <div className="cf-card" style={{ marginBottom: "24px" }}>
        <Skeleton height={24} width="35%" />
        <div style={{ marginTop: "12px" }}>
          <Skeleton height={14} width="65%" />
        </div>
      </div>
      <div className="cf-grid-2">
        <div className="cf-card">
          <Skeleton height={18} width="45%" />
          <div style={{ marginTop: "16px", display: "grid", gap: "10px" }}>
            <Skeleton height={14} />
            <Skeleton height={14} width="85%" />
            <Skeleton height={14} width="70%" />
          </div>
        </div>
        <div className="cf-card">
          <Skeleton height={18} width="45%" />
          <div style={{ marginTop: "16px", display: "grid", gap: "10px" }}>
            <Skeleton height={14} />
            <Skeleton height={14} width="85%" />
            <Skeleton height={14} width="70%" />
          </div>
        </div>
      </div>
    </div>
  );
}
