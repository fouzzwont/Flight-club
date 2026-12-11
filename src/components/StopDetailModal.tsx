import React, { useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  ThumbsDown,
  ThumbsUp,
  X,
  AlertCircle,
} from 'lucide-react';
import {
  ItineraryStop,
  OpenStatusCode,
  TripPhotoDiaryEntry,
} from '../types/flightClub';

interface StopDetailModalProps {
  stop: ItineraryStop;
  openStatus: { code: OpenStatusCode; label: string };
  rating?: 'up' | 'down';
  diaryEntry?: TripPhotoDiaryEntry;
  onRate: (placeId: string, vote: 'up' | 'down') => void;
  onSaveDiaryPhoto: (placeId: string, entry: TripPhotoDiaryEntry) => void;
  onClose: () => void;
}

async function compressDiaryImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read photo.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not open photo.'));
      img.onload = () => {
        const maxSide = 480;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.65));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const StopDetailModal: React.FC<StopDetailModalProps> = ({
  stop,
  openStatus,
  rating,
  diaryEntry,
  onRate,
  onSaveDiaryPhoto,
  onClose,
}) => {
  const photos = stop.place.photos.slice(0, 4);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  useEffect(() => {
    setSelectedIdx(0);
  }, [stop.place.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const activePhoto = photos[selectedIdx] || photos[0];
  const promptText =
    stop.place.photoChecklistPrompt ||
    `Take a quick snapshot outside ${stop.place.name} for your trip diary.`;

  const statusStyles =
    openStatus.code === 'open_now'
      ? {
          bg: 'var(--fc-success-bg)',
          border: 'var(--fc-success-border)',
          color: 'var(--fc-success)',
          Icon: CheckCircle2,
        }
      : openStatus.code === 'closing_soon'
        ? {
            bg: 'var(--fc-warning-bg)',
            border: 'var(--fc-warning-border)',
            color: 'var(--fc-warning)',
            Icon: Clock,
          }
        : openStatus.code === 'closed'
          ? {
              bg: 'var(--fc-danger-bg)',
              border: 'var(--fc-danger-border)',
              color: 'var(--fc-danger)',
              Icon: AlertCircle,
            }
          : {
              bg: 'var(--fc-surface-alt)',
              border: 'var(--fc-border)',
              color: 'var(--fc-muted)',
              Icon: Clock,
            };

  const StatusIcon = statusStyles.Icon;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const compressed = await compressDiaryImage(file);
      onSaveDiaryPhoto(stop.place.id, {
        dataUrl: compressed,
        prompt: promptText,
        caption: stop.place.name,
        takenAt: new Date().toISOString(),
      });
    } finally {
      setUploadingPhoto(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stop-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--fc-surface)',
          borderColor: 'var(--fc-border)',
          color: 'var(--fc-text)',
        }}
      >
        {/* Top Close Bar */}
        <div
          className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 border-b"
          style={{
            backgroundColor: 'var(--fc-surface)',
            borderColor: 'var(--fc-border)',
          }}
        >
          <div className="min-w-0">
            <p className="text-sm font-medium tabular-nums" style={{ color: 'var(--fc-muted)' }}>
              Stop {stop.order} · {stop.arrivalHHMM} – {stop.departureHHMM}
            </p>
            <h2 id="stop-detail-title" className="font-display text-xl font-bold truncate">
              {stop.place.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] min-w-[48px] px-3 rounded-xl border inline-flex items-center justify-center gap-1.5 font-semibold text-sm shrink-0"
            style={{
              backgroundColor: 'var(--fc-surface-alt)',
              borderColor: 'var(--fc-border)',
              color: 'var(--fc-text)',
            }}
          >
            <X className="w-5 h-5" />
            Close
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-6">
          {/* Hero Photo */}
          <div
            className="relative rounded-2xl overflow-hidden border h-56 sm:h-72 flex items-center justify-center"
            style={{
              backgroundColor: 'var(--fc-surface-alt)',
              borderColor: 'var(--fc-border)',
            }}
          >
            {activePhoto && !failedUrls[activePhoto.url] ? (
              <img
                src={activePhoto.url}
                alt={stop.place.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                onError={() =>
                  setFailedUrls((prev) => ({ ...prev, [activePhoto.url]: true }))
                }
              />
            ) : (
              <div className="p-6 text-center space-y-2" style={{ color: 'var(--fc-muted)' }}>
                <MapPin className="w-8 h-8 mx-auto" />
                <p className="text-base font-medium">{stop.place.name}</p>
              </div>
            )}

            <div className="absolute top-3 left-3">
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-semibold shadow-sm"
                style={{
                  backgroundColor: statusStyles.bg,
                  borderColor: statusStyles.border,
                  color: statusStyles.color,
                }}
              >
                <StatusIcon className="w-4 h-4" />
                {openStatus.label}
              </span>
            </div>
          </div>

          {/* Photo Attribution & 4-Photo Gallery */}
          {activePhoto && activePhoto.authorAttributions[0] && (
            <p className="text-sm" style={{ color: 'var(--fc-muted)' }}>
              Photo credit:{' '}
              {activePhoto.authorAttributions[0].uri ? (
                <a
                  href={activePhoto.authorAttributions[0].uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-medium"
                  style={{ color: 'var(--fc-primary)' }}
                >
                  {activePhoto.authorAttributions[0].displayName}
                </a>
              ) : (
                <span>{activePhoto.authorAttributions[0].displayName}</span>
              )}
            </p>
          )}

          {photos.length > 1 && (
            <div className="grid grid-cols-4 gap-2.5">
              {photos.map((photo, idx) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className="relative h-16 sm:h-20 rounded-xl overflow-hidden border-2 transition-all"
                  style={{
                    borderColor:
                      idx === selectedIdx
                        ? 'var(--fc-primary)'
                        : 'var(--fc-border)',
                  }}
                >
                  <img
                    src={photo.url}
                    alt={`${stop.place.name} view ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          {/* Why it's worth it */}
          <div
            className="rounded-2xl border p-4 sm:p-5 space-y-2"
            style={{
              backgroundColor: 'var(--fc-tint-bg)',
              borderColor: 'var(--fc-tint-border)',
            }}
          >
            <h3 className="font-display text-base font-bold">
              Why it&apos;s worth it
            </h3>
            <p className="text-base leading-relaxed">
              {stop.place.worthItSentence || stop.description}
            </p>
          </div>

          {/* Best time, Opening hours, Address */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div
              className="rounded-2xl border p-4 space-y-1.5"
              style={{
                backgroundColor: 'var(--fc-surface-alt)',
                borderColor: 'var(--fc-border)',
              }}
            >
              <p className="text-sm font-semibold" style={{ color: 'var(--fc-muted)' }}>
                Best time to visit
              </p>
              <p className="text-base font-medium">
                {stop.place.bestTimeToVisit ||
                  'Late morning or quiet afternoon hours.'}
              </p>
            </div>

            <div
              className="rounded-2xl border p-4 space-y-1.5"
              style={{
                backgroundColor: 'var(--fc-surface-alt)',
                borderColor: 'var(--fc-border)',
              }}
            >
              <p className="text-sm font-semibold" style={{ color: 'var(--fc-muted)' }}>
                Estimated cost
              </p>
              <p className="text-base font-medium">{stop.costLabel}</p>
            </div>
          </div>

          <div
            className="rounded-2xl border p-4 space-y-2"
            style={{
              backgroundColor: 'var(--fc-surface-alt)',
              borderColor: 'var(--fc-border)',
            }}
          >
            <p className="text-sm font-semibold" style={{ color: 'var(--fc-muted)' }}>
              Opening hours
            </p>
            {stop.place.weekdayDescriptions.length > 0 ? (
              <ul className="space-y-1 text-base">
                {stop.place.weekdayDescriptions.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            ) : (
              <p className="text-base">
                {stop.place.open24h
                  ? 'Open 24 hours'
                  : 'Check opening hours on Google Maps before leaving.'}
              </p>
            )}
          </div>

          <div
            className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            style={{
              backgroundColor: 'var(--fc-surface-alt)',
              borderColor: 'var(--fc-border)',
            }}
          >
            <div className="space-y-1">
              <p className="text-sm font-semibold" style={{ color: 'var(--fc-muted)' }}>
                Address
              </p>
              <p className="text-base">{stop.place.address}</p>
            </div>
            <a
              href={stop.place.googleMapsUri}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-xl font-semibold text-base shrink-0"
              style={{
                backgroundColor: 'var(--fc-primary)',
                color: 'var(--fc-primary-fg)',
              }}
            >
              View on Google Maps
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>

          {/* Thumbs Up / Down Rating */}
          <div
            className="rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3"
            style={{
              backgroundColor: 'var(--fc-surface-alt)',
              borderColor: 'var(--fc-border)',
            }}
          >
            <div>
              <p className="font-semibold text-base">How was this stop?</p>
              <p className="text-sm" style={{ color: 'var(--fc-muted)' }}>
                Your rating is saved with this trip.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onRate(stop.place.id, 'up')}
                className="inline-flex items-center gap-2 min-h-[48px] px-4 py-2 rounded-xl border font-semibold text-base"
                style={{
                  backgroundColor:
                    rating === 'up' ? 'var(--fc-success-bg)' : 'var(--fc-surface)',
                  borderColor:
                    rating === 'up' ? 'var(--fc-success)' : 'var(--fc-border)',
                  color:
                    rating === 'up' ? 'var(--fc-success)' : 'var(--fc-text)',
                }}
              >
                <ThumbsUp className="w-4 h-4" />
                Good spot
              </button>
              <button
                type="button"
                onClick={() => onRate(stop.place.id, 'down')}
                className="inline-flex items-center gap-2 min-h-[48px] px-4 py-2 rounded-xl border font-semibold text-base"
                style={{
                  backgroundColor:
                    rating === 'down' ? 'var(--fc-danger-bg)' : 'var(--fc-surface)',
                  borderColor:
                    rating === 'down' ? 'var(--fc-danger)' : 'var(--fc-border)',
                  color:
                    rating === 'down' ? 'var(--fc-danger)' : 'var(--fc-text)',
                }}
              >
                <ThumbsDown className="w-4 h-4" />
                Not for me
              </button>
            </div>
          </div>

          {/* Photo Checklist & Trip Diary */}
          <div
            className="rounded-2xl border p-4 sm:p-5 space-y-3"
            style={{
              backgroundColor: 'var(--fc-surface-alt)',
              borderColor: 'var(--fc-border)',
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="font-semibold text-base flex items-center gap-2">
                  <Camera className="w-5 h-5" style={{ color: 'var(--fc-primary)' }} />
                  Photo prompt for your trip diary
                </p>
                <p className="text-base" style={{ color: 'var(--fc-muted)' }}>
                  {promptText}
                </p>
              </div>
            </div>

            {diaryEntry?.dataUrl && (
              <div className="rounded-xl overflow-hidden border max-w-sm" style={{ borderColor: 'var(--fc-border)' }}>
                <img
                  src={diaryEntry.dataUrl}
                  alt={`Diary memory at ${stop.place.name}`}
                  className="w-full h-44 object-cover"
                />
              </div>
            )}

            <label
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl font-semibold text-base cursor-pointer border"
              style={{
                backgroundColor: 'var(--fc-surface)',
                borderColor: 'var(--fc-primary)',
                color: 'var(--fc-primary)',
              }}
            >
              <Camera className="w-4 h-4" />
              {uploadingPhoto
                ? 'Saving photo...'
                : diaryEntry
                  ? 'Replace diary photo'
                  : 'Add photo to trip diary'}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={handlePhotoUpload}
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
