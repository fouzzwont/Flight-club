import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import { COPY } from '../lib/copy';
import { PlacePhoto } from '../types/flightClub';
import { GeraldMascot } from './GeraldMascot';

interface PlacePhotoHeroProps {
  placeName: string;
  photos: PlacePhoto[];
  onOpenGallery: (startIndex: number) => void;
}

export const PlacePhotoHero: React.FC<PlacePhotoHeroProps> = ({
  placeName,
  photos,
  onOpenGallery,
}) => {
  const [index, setIndex] = useState(0);
  const [loadedMap, setLoadedMap] = useState<Record<string, boolean>>({});
  const [failedMap, setFailedMap] = useState<Record<string, boolean>>({});
  const touchStartX = useRef<number | null>(null);

  const visiblePhotos = photos.slice(0, 4);
  const current = visiblePhotos[index];

  useEffect(() => {
    setIndex(0);
  }, [placeName]);

  if (!current || failedMap[current.id]) {
    return (
      <div
        className="relative h-48 sm:h-52 w-full border-b flex flex-col items-center justify-center px-4 text-center gap-2"
        style={{
          backgroundColor: 'var(--fc-surface-alt)',
          borderColor: 'var(--fc-border)',
        }}
      >
        <GeraldMascot size="md" mood="gentle" />
        <p className="text-sm max-w-xs" style={{ color: 'var(--fc-muted)' }}>
          {COPY.killingTime.photoFallbackCaption}
        </p>
      </div>
    );
  }

  const isLoaded = Boolean(loadedMap[current.id]);
  const attribution = current.authorAttributions[0];

  const prev = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIndex((i) => (i - 1 + visiblePhotos.length) % visiblePhotos.length);
  };

  const next = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIndex((i) => (i + 1) % visiblePhotos.length);
  };

  return (
    <div
      className="relative h-48 sm:h-52 w-full border-b overflow-hidden select-none group"
      style={{
        backgroundColor: 'var(--fc-surface-alt)',
        borderColor: 'var(--fc-border)',
      }}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current == null) return;
        const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
        touchStartX.current = null;
        if (Math.abs(dx) > 40 && visiblePhotos.length > 1) {
          if (dx < 0) {
            setIndex((i) => (i + 1) % visiblePhotos.length);
          } else {
            setIndex((i) => (i - 1 + visiblePhotos.length) % visiblePhotos.length);
          }
        }
      }}
    >
      {!isLoaded && (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center px-4 text-center gap-2 z-10"
          style={{ backgroundColor: 'var(--fc-surface-alt)' }}
        >
          <GeraldMascot size="sm" mood="camera" />
          <span className="text-sm" style={{ color: 'var(--fc-muted)' }}>
            {COPY.killingTime.loadingPhotos}
          </span>
        </div>
      )}

      <img
        src={current.url}
        alt={`${placeName} photo ${index + 1}`}
        loading="lazy"
        referrerPolicy="no-referrer"
        onLoad={() =>
          setLoadedMap((prev) => ({ ...prev, [current.id]: true }))
        }
        onError={() =>
          setFailedMap((prev) => ({ ...prev, [current.id]: true }))
        }
        onClick={() => onOpenGallery(index)}
        className={`w-full h-full object-cover cursor-pointer transition-opacity duration-300 ${
          isLoaded ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Gradient scrim for readable attribution & controls */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-transparent" />

      {/* Slide controls with visible text labels and 48px tap targets */}
      {visiblePhotos.length > 1 && (
        <>
          <button
            type="button"
            onClick={prev}
            aria-label={`Previous photo of ${placeName}`}
            className="absolute left-2 top-1/2 -translate-y-1/2 min-h-[48px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1 z-20 shadow"
            style={{
              backgroundColor: 'var(--fc-surface)',
              borderColor: 'var(--fc-border)',
              color: 'var(--fc-text)',
            }}
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Prev</span>
          </button>
          <button
            type="button"
            onClick={next}
            aria-label={`Next photo of ${placeName}`}
            className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[48px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1 z-20 shadow"
            style={{
              backgroundColor: 'var(--fc-surface)',
              borderColor: 'var(--fc-border)',
              color: 'var(--fc-text)',
            }}
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </>
      )}

      {/* Attribution & Gallery Expand bar */}
      <div className="absolute inset-x-2.5 bottom-2 flex items-center justify-between gap-2 z-20 text-xs">
        <div className="truncate text-white bg-slate-950/85 px-2.5 py-1 rounded-lg border border-slate-700">
          {attribution ? (
            attribution.uri ? (
              <a
                href={attribution.uri}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="underline decoration-dotted"
              >
                Photo: {attribution.displayName}
              </a>
            ) : (
              <span>Photo: {attribution.displayName}</span>
            )
          ) : (
            <span>Place photo</span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onOpenGallery(index)}
          className="min-h-[48px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold shrink-0 shadow"
          style={{
            backgroundColor: 'var(--fc-surface)',
            borderColor: 'var(--fc-border)',
            color: 'var(--fc-text)',
          }}
          aria-label={`Open larger photo gallery for ${placeName}`}
        >
          <Expand className="w-4 h-4" style={{ color: 'var(--fc-primary)' }} />
          <span>
            Larger photo ({index + 1}/{visiblePhotos.length})
          </span>
        </button>
      </div>
    </div>
  );
};

interface PlacePhotoModalProps {
  placeName: string;
  photos: PlacePhoto[];
  initialIndex: number;
  onClose: () => void;
}

export const PlacePhotoModal: React.FC<PlacePhotoModalProps> = ({
  placeName,
  photos,
  initialIndex,
  onClose,
}) => {
  const visiblePhotos = photos.slice(0, 4);
  const [index, setIndex] = useState(
    Math.min(Math.max(0, initialIndex), Math.max(0, visiblePhotos.length - 1))
  );
  const [failedMap, setFailedMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && visiblePhotos.length > 1) {
        setIndex((i) => (i + 1) % visiblePhotos.length);
      }
      if (e.key === 'ArrowLeft' && visiblePhotos.length > 1) {
        setIndex((i) => (i - 1 + visiblePhotos.length) % visiblePhotos.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, visiblePhotos.length]);

  const current = visiblePhotos[index];
  const attribution = current?.authorAttributions[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${placeName} photo gallery`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-[var(--fc-surface)] border-2 border-[var(--fc-border)] rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 bg-[var(--fc-surface-alt)] border-b border-[var(--fc-border)] flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[var(--fc-text)]">
              {placeName}
            </h3>
            <p className="text-sm text-[var(--fc-muted)]">
              Photo {index + 1} of {visiblePhotos.length}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close photo gallery"
            className="min-h-[48px] px-4 py-2 rounded-xl bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] text-[var(--fc-text)] text-sm font-bold inline-flex items-center gap-1.5"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </div>

        <div className="relative bg-slate-900 h-72 sm:h-[420px] flex items-center justify-center">
          {!current || failedMap[current.id] ? (
            <div className="flex flex-col items-center justify-center gap-2 p-6 text-center">
              <GeraldMascot size="lg" mood="gentle" />
              <p className="text-sm text-slate-200">
                {COPY.killingTime.photoFallbackCaption}
              </p>
            </div>
          ) : (
            <img
              src={current.url}
              alt={`${placeName} gallery view ${index + 1}`}
              referrerPolicy="no-referrer"
              onError={() =>
                setFailedMap((prev) => ({ ...prev, [current.id]: true }))
              }
              className="w-full h-full object-contain"
            />
          )}

          {visiblePhotos.length > 1 && (
            <>
              <button
                type="button"
                onClick={() =>
                  setIndex(
                    (i) => (i - 1 + visiblePhotos.length) % visiblePhotos.length
                  )
                }
                aria-label="Previous photo"
                className="absolute left-3 top-1/2 -translate-y-1/2 min-h-[48px] px-3.5 py-2 rounded-xl bg-[var(--fc-surface)]/95 border border-[var(--fc-border)] text-[var(--fc-text)] text-sm font-bold inline-flex items-center gap-1 shadow"
              >
                <ChevronLeft className="w-5 h-5" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                onClick={() => setIndex((i) => (i + 1) % visiblePhotos.length)}
                aria-label="Next photo"
                className="absolute right-3 top-1/2 -translate-y-1/2 min-h-[48px] px-3.5 py-2 rounded-xl bg-[var(--fc-surface)]/95 border border-[var(--fc-border)] text-[var(--fc-text)] text-sm font-bold inline-flex items-center gap-1 shadow"
              >
                <span>Next</span>
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}
        </div>

        <div className="px-4 py-3 border-t border-[var(--fc-border)] flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-[var(--fc-muted)]">
            {attribution ? (
              attribution.uri ? (
                <a
                  href={attribution.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--fc-primary)] hover:underline font-medium"
                >
                  Photo credit: {attribution.displayName}
                </a>
              ) : (
                <span>Photo credit: {attribution.displayName}</span>
              )
            ) : (
              <span>Local area photo</span>
            )}
          </div>

          {visiblePhotos.length > 1 && (
            <div className="flex items-center gap-2">
              {visiblePhotos.map((ph, idx) => (
                <button
                  key={ph.id}
                  type="button"
                  onClick={() => setIndex(idx)}
                  aria-label={`Show photo ${idx + 1}`}
                  className={`min-h-[48px] px-2 py-1 rounded-lg overflow-hidden border inline-flex items-center gap-1.5 text-xs font-semibold ${
                    idx === index
                      ? 'border-[var(--fc-primary)] bg-[var(--fc-tint-bg)] text-[var(--fc-primary)]'
                      : 'border-[var(--fc-border)] text-[var(--fc-muted)]'
                  }`}
                >
                  <img
                    src={ph.url}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-10 h-8 rounded object-cover"
                  />
                  <span>{idx + 1}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
