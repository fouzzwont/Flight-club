import React, { useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin, Navigation, Plane } from 'lucide-react';
import { formatPlainDuration, formatPlainTime } from '../lib/dateFormat';
import { Airport, ItineraryStop } from '../types/flightClub';

interface KillingTimeMapViewProps {
  airport: Airport;
  stops: ItineraryStop[];
  selectedStopId: string | null;
  onSelectStop: (placeId: string) => void;
}

const CLIENT_MAPS_KEY = (
  import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
).trim();

export function buildMultiStopRouteUrl(
  airport: Airport,
  stops: ItineraryStop[]
): string {
  const origin = `${airport.lat},${airport.lon}`;
  const activeStops = stops.filter((s) => s.includedInCustomPlan);
  const chosen = activeStops.length > 0 ? activeStops : stops;

  if (chosen.length === 0) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${airport.name} (${airport.iata})`
    )}`;
  }

  const waypoints = chosen
    .map((s) => `${s.place.lat},${s.place.lon}`)
    .join('|');

  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
    origin
  )}&destination=${encodeURIComponent(origin)}&waypoints=${encodeURIComponent(
    waypoints
  )}&travelmode=transit`;
}

const StopMarker: React.FC<{
  stop: ItineraryStop;
  isSelected: boolean;
  onSelect: () => void;
}> = ({ stop, isSelected, onSelect }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: stop.place.lat, lng: stop.place.lon }}
        title={`${stop.order}. ${stop.place.name}`}
        onClick={onSelect}
      >
        <Pin
          background={isSelected ? '#F58220' : '#181D26'}
          borderColor={isSelected ? '#FFFFFF' : '#F58220'}
          glyphColor={isSelected ? '#0D0F12' : '#F58220'}
          scale={isSelected ? 1.25 : 1.05}
        >
          <span className="font-mono text-xs font-bold">{stop.order}</span>
        </Pin>
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={260} onCloseClick={onSelect}>
          <div className="text-[#0D0F12] space-y-1 p-0.5">
            <div className="font-bold text-sm">
              Stop {stop.order}: {stop.place.name}
            </div>
            <div className="text-xs">
              {formatPlainTime(stop.arrivalHHMM)} to{' '}
              {formatPlainTime(stop.departureHHMM)} (
              {formatPlainDuration(stop.durationMinutes)})
            </div>
            <a
              href={stop.place.googleMapsUri}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block text-xs font-semibold text-orange-700 underline"
            >
              Open in Google Maps
            </a>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const KillingTimeMapView: React.FC<KillingTimeMapViewProps> = ({
  airport,
  stops,
  selectedStopId,
  onSelectStop,
}) => {
  const [airportOpen, setAirportOpen] = useState(false);
  const [airportMarkerRef, airportMarker] = useAdvancedMarkerRef();
  const routeUrl = buildMultiStopRouteUrl(airport, stops);

  // If browser Maps JS API key is available, render live @vis.gl/react-google-maps interactive map
  if (CLIENT_MAPS_KEY) {
    return (
      <div className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl overflow-hidden shadow-sm">
        <div className="px-4 py-3 bg-[var(--fc-surface-alt)] border-b border-[var(--fc-border)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--fc-text)]">
            <MapPin className="w-4 h-4 text-[var(--fc-primary)]" />
            <span>
              {airport.iata} Airport and {stops.length} nearby stops
            </span>
          </div>
          <a
            href={routeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[48px] px-4 py-2 bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] rounded-xl text-sm font-bold inline-flex items-center gap-2"
          >
            <Navigation className="w-4 h-4" />
            <span>Open route in Google Maps</span>
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>

        <div className="h-[380px] sm:h-[440px] w-full">
          <APIProvider apiKey={CLIENT_MAPS_KEY} libraries={['marker']}>
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={{ lat: airport.lat, lng: airport.lon }}
              defaultZoom={11}
              gestureHandling="greedy"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1']}
            >
              <AdvancedMarker
                ref={airportMarkerRef}
                position={{ lat: airport.lat, lng: airport.lon }}
                title={`${airport.iata} — ${airport.name}`}
                onClick={() => setAirportOpen((v) => !v)}
              >
                <Pin
                  background="#10B981"
                  borderColor="#064E3B"
                  glyphColor="#064E3B"
                  scale={1.15}
                >
                  <span className="font-mono text-[10px] font-bold">
                    {airport.iata}
                  </span>
                </Pin>
              </AdvancedMarker>
              {airportOpen && airportMarker && (
                <InfoWindow
                  anchor={airportMarker}
                  maxWidth={220}
                  onCloseClick={() => setAirportOpen(false)}
                >
                  <div className="text-[#0D0F12] text-sm font-semibold">
                    {airport.iata} — {airport.name}
                  </div>
                </InfoWindow>
              )}

              {stops.map((stop) => (
                <StopMarker
                  key={stop.place.id}
                  stop={stop}
                  isSelected={selectedStopId === stop.place.id}
                  onSelect={() => onSelectStop(stop.place.id)}
                />
              ))}
            </GoogleMap>
          </APIProvider>
        </div>
      </div>
    );
  }

  // Clean coordinate map fallback when client JS key is absent (works offline / server-proxy mode)
  const points = [
    { id: airport.iata, lat: airport.lat, lon: airport.lon },
    ...stops.map((s) => ({
      id: s.place.id,
      lat: s.place.lat,
      lon: s.place.lon,
    })),
  ];
  const lats = points.map((p) => p.lat);
  const lons = points.map((p) => p.lon);
  const minLat = Math.min(...lats) - 0.015;
  const maxLat = Math.max(...lats) + 0.015;
  const minLon = Math.min(...lons) - 0.015;
  const maxLon = Math.max(...lons) + 0.015;
  const latSpan = Math.max(0.02, maxLat - minLat);
  const lonSpan = Math.max(0.02, maxLon - minLon);

  const project = (lat: number, lon: number) => ({
    x: 40 + ((lon - minLon) / lonSpan) * 520,
    y: 280 - ((lat - minLat) / latSpan) * 240,
  });

  const airportPt = project(airport.lat, airport.lon);
  const stopPts = stops.map((s) => ({
    stop: s,
    ...project(s.place.lat, s.place.lon),
  }));

  return (
    <div className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl overflow-hidden shadow-sm">
      <div className="px-4 py-3 bg-[var(--fc-surface-alt)] border-b border-[var(--fc-border)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--fc-text)]">
          <MapPin className="w-4 h-4 text-[var(--fc-primary)]" />
          <span>
            {airport.iata} Airport and {stops.length} stops map
          </span>
        </div>
        <a
          href={routeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[48px] px-4 py-2 bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] rounded-xl text-sm font-bold inline-flex items-center gap-2"
        >
          <Navigation className="w-4 h-4" />
          <span>Open route in Google Maps</span>
          <ExternalLink className="w-4 h-4" />
        </a>
      </div>

      <div className="p-4 bg-[var(--fc-surface-alt)]">
        <svg
          viewBox="0 0 600 320"
          className="w-full h-[300px] sm:h-[360px] rounded-xl bg-[#0F172A] border border-[var(--fc-border)]"
          role="img"
          aria-label={`Simple route map around ${airport.iata} airport`}
        >
          {[80, 160, 240].map((y) => (
            <line
              key={`grid-y-${y}`}
              x1="0"
              y1={y}
              x2="600"
              y2={y}
              stroke="#1E293B"
              strokeWidth="1"
            />
          ))}
          {[120, 240, 360, 480].map((x) => (
            <line
              key={`grid-x-${x}`}
              x1={x}
              y1="0"
              x2={x}
              y2="320"
              stroke="#1E293B"
              strokeWidth="1"
            />
          ))}

          {stopPts.length > 0 && (
            <polyline
              fill="none"
              stroke="#F58220"
              strokeWidth="2.5"
              strokeDasharray="6 4"
              points={[
                `${airportPt.x},${airportPt.y}`,
                ...stopPts.map((pt) => `${pt.x},${pt.y}`),
                `${airportPt.x},${airportPt.y}`,
              ].join(' ')}
            />
          )}

          {/* Airport node */}
          <g transform={`translate(${airportPt.x}, ${airportPt.y})`}>
            <circle r="18" fill="#065F46" stroke="#34D399" strokeWidth="2.5" />
            <text
              textAnchor="middle"
              dy="4"
              fill="#ECFDF5"
              fontSize="11"
              fontFamily="monospace"
              fontWeight="700"
            >
              {airport.iata}
            </text>
          </g>

          {/* Stop nodes */}
          {stopPts.map(({ stop, x, y }) => {
            const selected = selectedStopId === stop.place.id;
            return (
              <g
                key={stop.place.id}
                transform={`translate(${x}, ${y})`}
                onClick={() => onSelectStop(stop.place.id)}
                className="cursor-pointer"
              >
                <circle
                  r={selected ? 16 : 14}
                  fill={selected ? '#F58220' : '#1E293B'}
                  stroke="#F58220"
                  strokeWidth="2.5"
                />
                <text
                  textAnchor="middle"
                  dy="4"
                  fill={selected ? '#0D0F12' : '#F8FAFC'}
                  fontSize="12"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  {stop.order}
                </text>
              </g>
            );
          })}
        </svg>

        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="p-3 rounded-xl bg-[var(--fc-surface)] border border-[var(--fc-border)] flex items-center gap-2.5 text-sm">
            <Plane className="w-5 h-5 text-[var(--fc-success)] shrink-0" />
            <div className="min-w-0">
              <div className="font-semibold text-[var(--fc-text)] truncate">
                {airport.iata} — {airport.name}
              </div>
              <div className="text-xs text-[var(--fc-muted)]">
                Start and return airport
              </div>
            </div>
          </div>

          {stops.map((stop) => (
            <button
              key={stop.place.id}
              type="button"
              onClick={() => onSelectStop(stop.place.id)}
              className={`min-h-[48px] p-3 rounded-xl border text-left flex items-center justify-between gap-2 text-sm transition-colors ${
                selectedStopId === stop.place.id
                  ? 'bg-[var(--fc-tint-bg)] border-[var(--fc-primary)]'
                  : 'bg-[var(--fc-surface)] border-[var(--fc-border)] hover:bg-[var(--fc-surface-alt)]'
              }`}
            >
              <div className="min-w-0">
                <div className="font-semibold text-[var(--fc-text)] truncate">
                  Stop {stop.order}: {stop.place.name}
                </div>
                <div className="text-xs text-[var(--fc-muted)]">
                  {formatPlainTime(stop.arrivalHHMM)} to{' '}
                  {formatPlainTime(stop.departureHHMM)} ({stop.travelDistanceKm} km away)
                </div>
              </div>
              <a
                href={stop.place.googleMapsUri}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="text-[var(--fc-primary)] font-semibold hover:underline shrink-0 inline-flex items-center gap-1"
              >
                <span>Open map</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
