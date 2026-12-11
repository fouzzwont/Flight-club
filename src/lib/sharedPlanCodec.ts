import { getPlaceOpenStatus, parseHHMMToMinutes } from './killingTimeCalculator';
import { Bout, KillingTimePlan } from '../types/flightClub';

export interface SharedStopSnapshot {
  name: string;
  arrivalHHMM: string;
  departureHHMM: string;
  address: string;
  costLabel: string;
  googleMapsUri: string;
  openStatusLabel: string;
}

export interface SharedPlanSnapshot {
  v: 1;
  flightNumber: string;
  airline: string;
  date: string;
  airportIata: string;
  airportCity: string;
  backAtAirportByHHMM: string;
  backAtGateByHHMM: string;
  stops: SharedStopSnapshot[];
}

function toUrlSafeBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromUrlSafeBase64(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/');
  const mod = padded.length % 4;
  const full = mod === 0 ? padded : padded + '='.repeat(4 - mod);
  const binary = atob(full);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function createSharedPlanSnapshot(
  bout: Bout,
  plan: KillingTimePlan
): SharedPlanSnapshot {
  const chosenStops = plan.stops.filter((s) => s.includedInCustomPlan);
  const stopsToShare = chosenStops.length > 0 ? chosenStops : plan.stops;
  const dayOfWeek = new Date(`${bout.date}T12:00:00`).getDay();

  return {
    v: 1,
    flightNumber: bout.flightNumber,
    airline: bout.airline,
    date: bout.date,
    airportIata: plan.airport.iata,
    airportCity: plan.airport.city,
    backAtAirportByHHMM: plan.window.backAtAirportByHHMM,
    backAtGateByHHMM: plan.window.backAtGateByHHMM,
    stops: stopsToShare.map((s) => ({
      name: s.place.name,
      arrivalHHMM: s.arrivalHHMM,
      departureHHMM: s.departureHHMM,
      address: s.place.address,
      costLabel: s.costLabel,
      googleMapsUri: s.place.googleMapsUri,
      openStatusLabel: getPlaceOpenStatus(
        s.place,
        Number.isNaN(dayOfWeek) ? 1 : dayOfWeek,
        parseHHMMToMinutes(s.arrivalHHMM)
      ).label,
    })),
  };
}

export function encodeSharedPlan(snapshot: SharedPlanSnapshot): string {
  return toUrlSafeBase64(JSON.stringify(snapshot));
}

export function decodeSharedPlan(encoded: string): SharedPlanSnapshot | null {
  try {
    if (!encoded) return null;
    const json = fromUrlSafeBase64(encoded.trim());
    const parsed = JSON.parse(json) as Partial<SharedPlanSnapshot>;
    if (
      !parsed ||
      typeof parsed.airportIata !== 'string' ||
      typeof parsed.backAtAirportByHHMM !== 'string' ||
      !Array.isArray(parsed.stops)
    ) {
      return null;
    }
    return {
      v: 1,
      flightNumber: String(parsed.flightNumber || 'Flight'),
      airline: String(parsed.airline || ''),
      date: String(parsed.date || ''),
      airportIata: parsed.airportIata,
      airportCity: String(parsed.airportCity || ''),
      backAtAirportByHHMM: parsed.backAtAirportByHHMM,
      backAtGateByHHMM: String(parsed.backAtGateByHHMM || ''),
      stops: parsed.stops.map((s) => ({
        name: String(s.name || 'Stop'),
        arrivalHHMM: String(s.arrivalHHMM || ''),
        departureHHMM: String(s.departureHHMM || ''),
        address: String(s.address || ''),
        costLabel: String(s.costLabel || ''),
        googleMapsUri: String(s.googleMapsUri || ''),
        openStatusLabel: String(s.openStatusLabel || 'Open now'),
      })),
    };
  } catch {
    return null;
  }
}

export function buildSharedPlanUrl(
  bout: Bout,
  plan: KillingTimePlan,
  origin?: string
): string {
  const base =
    origin ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://flightclub.app');
  const encoded = encodeSharedPlan(createSharedPlanSnapshot(bout, plan));
  return `${base}/shared-plan?p=${encodeURIComponent(encoded)}`;
}
