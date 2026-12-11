import React from 'react';
import {
  ArrowLeft,
  Clock,
  ExternalLink,
  MapPin,
  Plane,
  ShieldAlert,
  CheckCircle2,
} from 'lucide-react';
import { decodeSharedPlan } from '../lib/sharedPlanCodec';

interface SharedPlanPageProps {
  encodedPlan: string;
  onOpenApp: () => void;
}

export const SharedPlanPage: React.FC<SharedPlanPageProps> = ({
  encodedPlan,
  onOpenApp,
}) => {
  const snapshot = React.useMemo(
    () => decodeSharedPlan(encodedPlan),
    [encodedPlan]
  );

  if (!snapshot) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4 space-y-5">
        <div
          className="rounded-3xl p-8 border space-y-4 text-center"
          style={{
            backgroundColor: 'var(--fc-surface)',
            borderColor: 'var(--fc-border)',
            color: 'var(--fc-text)',
          }}
        >
          <h1 className="font-display text-2xl font-bold">
            This shared plan link is missing or incomplete
          </h1>
          <p style={{ color: 'var(--fc-muted)' }} className="text-base">
            Please ask your traveler to tap "Share plan with family" again to send you a fresh link.
          </p>
          <button
            type="button"
            onClick={onOpenApp}
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl font-semibold text-base transition-opacity hover:opacity-90"
            style={{
              backgroundColor: 'var(--fc-primary)',
              color: 'var(--fc-primary-fg)',
            }}
          >
            <ArrowLeft className="w-5 h-5" />
            Open Flight Club
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto py-6 sm:py-10 px-4 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-medium" style={{ color: 'var(--fc-muted)' }}>
          <Plane className="w-4 h-4" />
          <span>Shared read-only layover plan</span>
        </div>
        <button
          type="button"
          onClick={onOpenApp}
          className="inline-flex items-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl font-semibold text-base border transition-colors"
          style={{
            backgroundColor: 'var(--fc-surface)',
            borderColor: 'var(--fc-border)',
            color: 'var(--fc-text)',
          }}
        >
          <ArrowLeft className="w-4 h-4" />
          Open Flight Club
        </button>
      </div>

      {/* Header with Be back at the airport by HH:MM */}
      <section
        className="rounded-3xl border p-6 sm:p-8 space-y-5"
        style={{
          backgroundColor: 'var(--fc-surface)',
          borderColor: 'var(--fc-border)',
        }}
      >
        <div className="space-y-1">
          <p className="text-sm font-medium" style={{ color: 'var(--fc-muted)' }}>
            {snapshot.airline ? `${snapshot.airline} · ` : ''}
            {snapshot.flightNumber}
            {snapshot.date ? ` · ${snapshot.date}` : ''} · {snapshot.airportIata} (
            {snapshot.airportCity})
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold leading-snug">
            Be back at the airport by{' '}
            <span className="tabular-nums" style={{ color: 'var(--fc-primary)' }}>
              {snapshot.backAtAirportByHHMM}
            </span>
          </h1>
          {snapshot.backAtGateByHHMM && (
            <p className="text-base" style={{ color: 'var(--fc-muted)' }}>
              Be at the boarding gate by{' '}
              <strong className="tabular-nums" style={{ color: 'var(--fc-text)' }}>
                {snapshot.backAtGateByHHMM}
              </strong>
              .
            </p>
          )}
        </div>

        <div
          className="rounded-2xl border p-4 flex items-start gap-3"
          style={{
            backgroundColor: 'var(--fc-warning-bg)',
            borderColor: 'var(--fc-warning-border)',
            color: 'var(--fc-text)',
          }}
        >
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--fc-warning)' }} />
          <p className="text-base leading-relaxed">
            Leave the airport only if you are sure you can be back in time. Check whether you need a transit visa.
          </p>
        </div>
      </section>

      {/* Stops list */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold">
          Planned stops ({snapshot.stops.length})
        </h2>

        {snapshot.stops.length === 0 ? (
          <div
            className="rounded-2xl border p-6 text-base"
            style={{
              backgroundColor: 'var(--fc-surface)',
              borderColor: 'var(--fc-border)',
              color: 'var(--fc-muted)',
            }}
          >
            No stops selected in this shared plan yet.
          </div>
        ) : (
          <div className="space-y-4">
            {snapshot.stops.map((stop, idx) => (
              <article
                key={`${stop.name}-${idx}`}
                className="rounded-2xl border p-5 sm:p-6 space-y-3"
                style={{
                  backgroundColor: 'var(--fc-surface)',
                  borderColor: 'var(--fc-border)',
                }}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p
                      className="text-sm font-semibold tabular-nums flex items-center gap-1.5"
                      style={{ color: 'var(--fc-primary)' }}
                    >
                      <Clock className="w-4 h-4" />
                      Stop {idx + 1} · {stop.arrivalHHMM} – {stop.departureHHMM}
                    </p>
                    <h3 className="font-display text-xl font-bold">
                      {stop.name}
                    </h3>
                  </div>

                  <span
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-semibold shrink-0"
                    style={{
                      backgroundColor: 'var(--fc-success-bg)',
                      borderColor: 'var(--fc-success-border)',
                      color: 'var(--fc-success)',
                    }}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {stop.openStatusLabel}
                  </span>
                </div>

                {stop.address && (
                  <p
                    className="text-base flex items-start gap-2"
                    style={{ color: 'var(--fc-muted)' }}
                  >
                    <MapPin className="w-4 h-4 shrink-0 mt-1" />
                    <span>{stop.address}</span>
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t" style={{ borderColor: 'var(--fc-border)' }}>
                  <span className="text-sm font-medium" style={{ color: 'var(--fc-muted)' }}>
                    Estimated cost: <strong style={{ color: 'var(--fc-text)' }}>{stop.costLabel}</strong>
                  </span>
                  {stop.googleMapsUri && (
                    <a
                      href={stop.googleMapsUri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 min-h-[48px] px-4 py-2 rounded-xl font-semibold text-base"
                      style={{
                        backgroundColor: 'var(--fc-primary)',
                        color: 'var(--fc-primary-fg)',
                      }}
                    >
                      View on Google Maps
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
