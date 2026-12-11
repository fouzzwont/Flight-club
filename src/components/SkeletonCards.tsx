import React from 'react';

interface SkeletonListProps {
  count?: number;
  label?: string;
}

export const FlightListSkeleton: React.FC<SkeletonListProps> = ({
  count = 3,
  label = 'Loading flight options',
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className="space-y-3"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 space-y-3 fc-shimmer-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="h-5 w-44 rounded-lg fc-shimmer-bar" />
            <div className="h-7 w-28 rounded-lg fc-shimmer-bar" />
          </div>
          <div className="h-6 w-3/4 max-w-sm rounded-lg fc-shimmer-bar" />
          <div className="h-4 w-full max-w-lg rounded-lg fc-shimmer-bar" />
          <div className="flex items-center gap-3 pt-1">
            <div className="h-11 w-40 rounded-xl fc-shimmer-bar" />
            <div className="h-11 w-36 rounded-xl fc-shimmer-bar" />
          </div>
        </div>
      ))}
    </div>
  );
};

export const PlacesListSkeleton: React.FC<SkeletonListProps> = ({
  count = 2,
  label = 'Loading nearby places',
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className="grid grid-cols-1 md:grid-cols-2 gap-4"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl overflow-hidden fc-shimmer-card"
        >
          <div className="h-44 w-full fc-shimmer-bar" />
          <div className="p-5 space-y-3">
            <div className="h-6 w-2/3 rounded-lg fc-shimmer-bar" />
            <div className="h-4 w-1/2 rounded-lg fc-shimmer-bar" />
            <div className="h-4 w-full rounded-lg fc-shimmer-bar" />
            <div className="h-12 w-full rounded-xl fc-shimmer-bar" />
          </div>
        </div>
      ))}
    </div>
  );
};

export const TripCardSkeleton: React.FC<SkeletonListProps> = ({
  count = 2,
  label = 'Loading trips',
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className="grid grid-cols-1 md:grid-cols-2 gap-4"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 space-y-4 fc-shimmer-card"
        >
          <div className="flex justify-between gap-2">
            <div className="h-5 w-40 rounded-lg fc-shimmer-bar" />
            <div className="h-5 w-20 rounded-lg fc-shimmer-bar" />
          </div>
          <div className="h-7 w-5/6 rounded-lg fc-shimmer-bar" />
          <div className="h-14 w-full rounded-xl fc-shimmer-bar" />
          <div className="flex justify-between gap-3 pt-2">
            <div className="h-12 w-28 rounded-xl fc-shimmer-bar" />
            <div className="h-12 w-36 rounded-xl fc-shimmer-bar" />
          </div>
        </div>
      ))}
    </div>
  );
};
