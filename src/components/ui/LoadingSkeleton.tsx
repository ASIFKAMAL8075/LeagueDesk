import React from 'react';

export const SkeletonBlock: React.FC<{ className?: string }> = ({ className = 'h-6 w-full' }) => (
  <div className={`animate-pulse bg-[#151D29] border border-[#263142]/60 rounded ${className}`} />
);

export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <div className="kpl-panel overflow-hidden">
    <div className="p-4 border-b border-[#263142]">
      <SkeletonBlock className="h-5 w-48" />
    </div>
    <div className="divide-y divide-[#263142]">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1">
            <SkeletonBlock className="h-8 w-8 rounded" />
            <SkeletonBlock className="h-4 w-36" />
          </div>
          <SkeletonBlock className="h-4 w-24" />
        </div>
      ))}
    </div>
  </div>
);
