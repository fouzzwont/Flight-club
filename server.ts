import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { GERALD_SYSTEM_PROMPT } from './src/lib/geraldPrompt.ts';
import {
  getNearbyCityAirports,
  normalizeAirportDeparturesToAlternates,
} from './src/lib/flightNormalization.ts';
import {
  FlightProviderError,
  MockFlightDataProvider,
  canSpendLiveCall,
  checkClientRateLimit,
  getActiveFlightDataProvider,
  getServerFlightDataConfig,
  getUsageSnapshot,
} from './server/flightData/index.ts';
import {
  BookingProviderError,
  confirmTestBooking,
  createBookingOrder,
  getBookingOffer,
  getBookingOrder,
  getBookingProviderInfo,
  getBookingSeatMaps,
  searchBookingFlights,
} from './server/booking/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL = 'gemini-4-hydrogen';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'flight-club-server',
      },
    },
  });
}

function getApiErrorPayload(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('GEMINI_API_KEY')) {
    return { status: 503, message: 'Live help is not set up on the server right now.' };
  }
  if (msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return { status: 403, message: 'The live help key is not working right now. Please check Settings.' };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return { status: 429, message: 'Too many requests at once. Please wait a moment and try again.' };
  }
  return { status: 500, message: msg || 'Something went wrong. Please try again.' };
}

function getMapsServerKey(): string {
  return (
    process.env.GOOGLE_MAPS_API_KEY ||
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    ''
  ).trim();
}

const MAPS_SOLUTION_ID = 'gmp_mcp_codeassist_v1';

const HOTEL_FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.location',
  'places.rating',
  'places.userRatingCount',
  'places.photos',
  'places.googleMapsUri',
  'places.websiteUri',
].join(',');

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return Number((2 * R * Math.asin(Math.sqrt(a))).toFixed(1));
}

const PLACES_FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.location',
  'places.rating',
  'places.userRatingCount',
  'places.regularOpeningHours',
  'places.priceLevel',
  'places.primaryType',
  'places.types',
  'places.photos',
  'places.googleMapsUri',
  'places.accessibilityOptions',
  'places.goodForChildren',
  'places.editorialSummary',
].join(',');

function mapGoogleCategory(
  primaryType?: string,
  types: string[] = []
): 'food' | 'park' | 'museum' | 'market' | 'viewpoint' | 'neighborhood' {
  const t = `${primaryType || ''} ${types.join(' ')}`.toLowerCase();
  if (t.includes('museum') || t.includes('art_gallery')) return 'museum';
  if (t.includes('market') || t.includes('food_court')) return 'market';
  if (t.includes('park') || t.includes('botanical') || t.includes('garden'))
    return 'park';
  if (
    t.includes('restaurant') ||
    t.includes('cafe') ||
    t.includes('bakery') ||
    t.includes('coffee')
  ) {
    return 'food';
  }
  if (t.includes('tourist_attraction') || t.includes('observation')) {
    return 'viewpoint';
  }
  return 'neighborhood';
}

function mapGooglePriceLevel(
  level?: string
): 'FREE' | 'INEXPENSIVE' | 'MODERATE' | 'EXPENSIVE' {
  switch (level) {
    case 'PRICE_LEVEL_FREE':
      return 'FREE';
    case 'PRICE_LEVEL_INEXPENSIVE':
      return 'INEXPENSIVE';
    case 'PRICE_LEVEL_MODERATE':
      return 'MODERATE';
    case 'PRICE_LEVEL_EXPENSIVE':
    case 'PRICE_LEVEL_VERY_EXPENSIVE':
      return 'EXPENSIVE';
    default:
      return 'INEXPENSIVE';
  }
}

interface RawGooglePlace {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  primaryType?: string;
  types?: string[];
  regularOpeningHours?: {
    weekdayDescriptions?: string[];
    periods?: Array<{
      open?: { day?: number; hour?: number; minute?: number };
      close?: { day?: number; hour?: number; minute?: number };
    }>;
  };
  googleMapsUri?: string;
  accessibilityOptions?: { wheelchairAccessibleEntrance?: boolean };
  goodForChildren?: boolean;
  editorialSummary?: { text?: string };
  photos?: Array<{
    name?: string;
    widthPx?: number;
    heightPx?: number;
    authorAttributions?: Array<{ displayName?: string; uri?: string }>;
  }>;
}

function normalizeGooglePlace(raw: RawGooglePlace) {
  const id = raw.id || `gplace-${Math.random().toString(36).slice(2, 8)}`;
  const rawPeriods = raw.regularOpeningHours?.periods || [];
  const open24h =
    rawPeriods.length === 1 &&
    rawPeriods[0].open?.day === 0 &&
    rawPeriods[0].open?.hour === 0 &&
    rawPeriods[0].open?.minute === 0 &&
    !rawPeriods[0].close;

  const periods = rawPeriods
    .filter((p) => p.open && p.close)
    .map((p) => ({
      openDay: Number(p.open?.day ?? 0),
      openHour: Number(p.open?.hour ?? 0),
      openMinute: Number(p.open?.minute ?? 0),
      closeDay: Number(p.close?.day ?? p.open?.day ?? 0),
      closeHour: Number(p.close?.hour ?? 23),
      closeMinute: Number(p.close?.minute ?? 59),
    }));

  const photos = (raw.photos || [])
    .slice(0, 4)
    .filter((ph) => typeof ph.name === 'string' && ph.name.startsWith('places/'))
    .map((ph, idx) => ({
      id: `${id}-ph-${idx}`,
      url: `/api/places/photo?name=${encodeURIComponent(ph.name!)}&maxWidthPx=900`,
      widthPx: ph.widthPx,
      heightPx: ph.heightPx,
      authorAttributions: (ph.authorAttributions || []).map((a) => ({
        displayName: a.displayName || 'Google Maps Contributor',
        uri: a.uri
          ? a.uri.startsWith('//')
            ? `https:${a.uri}`
            : a.uri
          : undefined,
      })),
    }));

  const name = raw.displayName?.text || 'Nearby Venue';
  const address = raw.formattedAddress || '';

  const category = mapGoogleCategory(raw.primaryType, raw.types);
  const priceLevel = mapGooglePriceLevel(raw.priceLevel);
  const summaryHint =
    raw.editorialSummary?.text ||
    `${name} (${raw.primaryType?.replace(/_/g, ' ') || 'local spot'}) near the transit corridor.`;

  return {
    id,
    name,
    primaryCategory: category,
    address,
    lat: Number(raw.location?.latitude ?? 0),
    lon: Number(raw.location?.longitude ?? 0),
    rating: Number(raw.rating ?? 4.3),
    userRatingCount: Number(raw.userRatingCount ?? 0),
    priceLevel,
    open24h,
    weekdayDescriptions: raw.regularOpeningHours?.weekdayDescriptions || [],
    periods,
    wheelchairAccessible: Boolean(
      raw.accessibilityOptions?.wheelchairAccessibleEntrance
    ),
    goodForChildren: raw.goodForChildren ?? true,
    stepFreeAccess: Boolean(
      raw.accessibilityOptions?.wheelchairAccessibleEntrance
    ),
    seatingAvailable: category === 'food' || category === 'park' || category === 'museum',
    restroomsNearby: category !== 'viewpoint',
    lowWalking: category === 'food',
    shoppingSpot: category === 'market' || category === 'neighborhood',
    quietSpot: category === 'park' || category === 'museum',
    worthItSentence: summaryHint,
    bestTimeToVisit:
      category === 'market' || category === 'food'
        ? 'Late morning or mid-afternoon outside peak rush.'
        : 'Mid-morning or afternoon daylight.',
    photoChecklistPrompt: `Take a quick snapshot outside ${name} to remember your layover.`,
    typicalCostEstimate:
      priceLevel === 'FREE'
        ? 'Free entry'
        : priceLevel === 'INEXPENSIVE'
          ? 'Around $10 – $20 per person'
          : priceLevel === 'MODERATE'
            ? 'Around $20 – $40 per person'
            : 'Around $45+ per person',
    googleMapsUri:
      raw.googleMapsUri ||
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${name} ${address}`
      )}`,
    photos,
    summaryHint,
    dataSource: 'google' as const,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const cfg = getServerFlightDataConfig();
    res.json({
      ok: true,
      hasKey: Boolean(process.env.GEMINI_API_KEY),
      hasMapsKey: Boolean(getMapsServerKey()),
      dataMode: cfg.dataMode,
      hasFlightKey: cfg.configured,
    });
  });

  // 0a. Runtime flight data source & quota info (never leaks secrets)
  app.get('/api/flight-data/config', (_req: Request, res: Response) => {
    const cfg = getServerFlightDataConfig();
    const usage = getUsageSnapshot(cfg.dailyLimit, cfg.monthlyLimit);
    const useMock = cfg.dataMode === 'demo' || !cfg.configured;
    const provider = getActiveFlightDataProvider(false);

    res.json({
      dataMode: cfg.dataMode,
      providerName: provider.providerName,
      apiProvider: useMock ? 'mock' : cfg.apiProvider,
      configured: cfg.configured,
      dailyUsed: usage.dailyUsed,
      dailyLimit: usage.dailyLimit,
      monthlyUsed: usage.monthlyUsed,
      monthlyLimit: usage.monthlyLimit,
      quotaWarning: usage.quotaWarning,
      quotaPaused: usage.quotaPaused,
      cacheTtlSeconds: Math.round(cfg.cacheTtlMs / 1000),
      mapsHotelsConfigured: Boolean(getMapsServerKey()),
    });
  });

  // 0b. Live flight status lookup (or sample provider if isSample / demo mode)
  app.post('/api/flight-status', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'local';
    if (!checkClientRateLimit(`status:${clientIp}`, 30)) {
      res.status(429).json({
        error: 'Too many flight checks right now. Please wait a minute before checking again.',
      });
      return;
    }

    try {
      const {
        flightNumber,
        date,
        originIata,
        destinationIata,
        connectingFlight,
        isSample,
      } = req.body ?? {};

      if (!flightNumber || !date) {
        res.status(400).json({ error: 'Flight number and date are required.' });
        return;
      }

      const cfg = getServerFlightDataConfig();
      if (!isSample && cfg.dataMode === 'live' && !cfg.configured) {
        res.status(503).json({
          error:
            'Live flight lookup is not configured on the server yet. You can still enter flight details yourself or switch DATA_MODE to demo.',
          notConfigured: true,
        });
        return;
      }

      const provider = getActiveFlightDataProvider(Boolean(isSample));
      const status = await provider.getFlightStatus(
        String(flightNumber),
        String(date),
        {
          originIata: originIata ? String(originIata) : undefined,
          destinationIata: destinationIata ? String(destinationIata) : undefined,
          connectingFlight: connectingFlight || undefined,
        }
      );

      res.json({
        status,
        usage: getUsageSnapshot(cfg.dailyLimit, cfg.monthlyLimit),
      });
    } catch (err) {
      if (err instanceof FlightProviderError) {
        res.status(err.status).json({
          error: err.message,
          code: err.code,
          quotaExceeded: err.code === 'QUOTA_EXCEEDED',
        });
        return;
      }
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Could not check flight status.',
      });
    }
  });

  // 0c. Real alternate flights from origin + nearby city airports
  app.post('/api/alternate-flights', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'local';
    if (!checkClientRateLimit(`alt:${clientIp}`, 20)) {
      res.status(429).json({
        error: 'Too many schedule checks right now. Please wait a minute.',
      });
      return;
    }

    try {
      const {
        originIata,
        destinationIata,
        date,
        afterIso,
        originalAirlineCode,
        originalFlightNumber,
        includeNearbyAirports = true,
        isSample,
      } = req.body ?? {};

      const orig = String(originIata || '').trim().toUpperCase();
      const dest = String(destinationIata || '').trim().toUpperCase();
      if (!/^[A-Z]{3}$/.test(orig) || !/^[A-Z]{3}$/.test(dest)) {
        res.status(400).json({ error: 'Valid origin and destination airport codes are required.' });
        return;
      }

      const cfg = getServerFlightDataConfig();
      const flightDate = String(date || new Date().toISOString().slice(0, 10)).slice(0, 10);

      if (Boolean(isSample) || cfg.dataMode === 'demo' || !cfg.configured) {
        if (!isSample && cfg.dataMode === 'live' && !cfg.configured) {
          res.json({
            options: [],
            source: 'cached',
            checkedAt: new Date().toISOString(),
            searchedAirports: [orig],
            notice: 'Live airline schedule lookup requires AERODATABOX_API_KEY on the server.',
          });
          return;
        }
        const mock = new MockFlightDataProvider();
        const fromIso = afterIso || `${flightDate}T08:00:00Z`;
        const toIso = new Date(Date.parse(fromIso) + 22 * 3600_000).toISOString();
        const dep = await mock.getAirportDepartures(orig, fromIso, toIso);
        const options = normalizeAirportDeparturesToAlternates(
          [{ airportIata: orig, items: dep.items }],
          {
            originIata: orig,
            destinationIata: dest,
            date: flightDate,
            originalAirlineCode,
            originalFlightNumber,
            dataSource: 'sample',
          }
        );
        res.json({
          options,
          source: 'sample',
          checkedAt: dep.checkedAt,
          searchedAirports: [orig],
        });
        return;
      }

      const provider = getActiveFlightDataProvider(false);
      const startMs = afterIso ? Date.parse(afterIso) : Date.now();
      const safeStartMs = Number.isNaN(startMs) ? Date.now() : startMs;
      const fromIso = new Date(safeStartMs).toISOString();
      const toIso = new Date(safeStartMs + 22 * 3600_000).toISOString();

      const nearby = includeNearbyAirports
        ? getNearbyCityAirports(orig).slice(0, 2)
        : [];
      const airportsToSearch = [orig, ...nearby];

      const batches: Array<{
        airportIata: string;
        items: Awaited<ReturnType<typeof provider.getAirportDepartures>>['items'];
      }> = [];
      let resolvedSource: 'live' | 'cached' | 'sample' = 'live';
      let latestCheckedAt = new Date().toISOString();

      for (const code of airportsToSearch) {
        const budget = canSpendLiveCall(cfg.dailyLimit, cfg.monthlyLimit);
        if (!budget.allowed && batches.length > 0) break;
        try {
          const result = await provider.getAirportDepartures(code, fromIso, toIso);
          batches.push({ airportIata: code, items: result.items });
          if (result.source === 'cached') resolvedSource = 'cached';
          latestCheckedAt = result.checkedAt;
        } catch (err) {
          if (err instanceof FlightProviderError && err.code === 'QUOTA_EXCEEDED') {
            if (batches.length > 0) break;
            throw err;
          }
        }
      }

      const options = normalizeAirportDeparturesToAlternates(batches, {
        originIata: orig,
        destinationIata: dest,
        date: flightDate,
        afterEpochMs: safeStartMs - 15 * 60_000,
        originalAirlineCode,
        originalFlightNumber,
        dataSource: resolvedSource,
        maxResults: 8,
      });

      res.json({
        options,
        source: resolvedSource,
        checkedAt: latestCheckedAt,
        searchedAirports: batches.map((b) => b.airportIata),
      });
    } catch (err) {
      if (err instanceof FlightProviderError) {
        res.status(err.status).json({
          error: err.message,
          code: err.code,
          quotaExceeded: err.code === 'QUOTA_EXCEEDED',
        });
        return;
      }
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load alternate flights.',
      });
    }
  });

  // 0d. Airport metadata lookup
  app.post('/api/airport-info', async (req: Request, res: Response) => {
    try {
      const { code, isSample } = req.body ?? {};
      if (!code || typeof code !== 'string') {
        res.status(400).json({ error: 'Airport code is required.' });
        return;
      }
      const provider = getActiveFlightDataProvider(Boolean(isSample));
      const airport = await provider.getAirportInfo(code);
      res.json({ airport });
    } catch (err) {
      if (err instanceof FlightProviderError) {
        res.status(err.status).json({ error: err.message, code: err.code });
        return;
      }
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to look up airport.',
      });
    }
  });

  // 0d-2. Flight Booking search & confirmation (Stage 1 mock catalog; Stage 2 Duffel/Amadeus adapters)
  app.get('/api/booking/provider-info', (_req: Request, res: Response) => {
    res.json(getBookingProviderInfo());
  });

  app.post('/api/booking/search', async (req: Request, res: Response) => {
    try {
      const { originIata, destinationIata, date, travelers } = req.body ?? {};
      const cleanOrig = String(originIata || '').trim().toUpperCase();
      const cleanDest = String(destinationIata || '').trim().toUpperCase();
      const cleanDate = String(date || new Date().toISOString().slice(0, 10)).trim().slice(0, 10);
      const count = Math.min(9, Math.max(1, Number(travelers || 1)));

      if (cleanOrig.length < 3 || cleanDest.length < 3) {
        res.status(400).json({ error: 'Please pick both a departure and arrival airport.' });
        return;
      }
      if (cleanOrig === cleanDest) {
        res.status(400).json({ error: 'Your starting airport and destination must be different.' });
        return;
      }

      const result = await searchBookingFlights({
        originIata: cleanOrig,
        destinationIata: cleanDest,
        date: cleanDate,
        travelers: count,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Could not search available flights.',
      });
    }
  });

  app.post('/api/booking/offer', async (req: Request, res: Response) => {
    try {
      const { offerId, expectedTotalAmount, fallbackOffer, simulateScenario } = req.body ?? {};
      const cleanId = String(offerId || '').trim();
      if (!cleanId) {
        res.status(400).json({ error: 'An offer ID is required.' });
        return;
      }
      const result = await getBookingOffer(cleanId, {
        expectedTotalAmount:
          typeof expectedTotalAmount === 'number' ? expectedTotalAmount : undefined,
        fallbackOffer,
        simulateScenario,
      });
      res.json(result);
    } catch (err) {
      if (err instanceof BookingProviderError) {
        res.status(err.httpStatus).json({
          code: err.code,
          error: err.message,
          previousTotal: err.previousTotal,
          updatedTotal: err.updatedTotal,
          updatedOffer: err.updatedOffer,
        });
        return;
      }
      res.status(500).json({
        code: 'BOOKING_FAILED',
        error: err instanceof Error ? err.message : 'Could not check flight offer.',
      });
    }
  });

  app.get('/api/booking/seat-maps/:offerId', async (req: Request, res: Response) => {
    try {
      const offerId = String(req.params.offerId || '').trim();
      if (!offerId) {
        res.status(400).json({ error: 'Offer ID is required.' });
        return;
      }
      const seats = await getBookingSeatMaps(offerId);
      res.json({ offerId, seats });
    } catch {
      res.json({ offerId: req.params.offerId, seats: [] });
    }
  });

  app.post('/api/booking/order', async (req: Request, res: Response) => {
    try {
      const {
        offerId,
        offer,
        travelers,
        traveler,
        addCheckedBag,
        confirmNewPrice,
        expectedTotalAmount,
        simulateScenario,
      } = req.body ?? {};
      if (!offer || !offerId || !traveler?.fullName?.trim() || !traveler?.email?.trim()) {
        res.status(400).json({
          code: 'BOOKING_FAILED',
          error: 'Please enter the traveler name and email before confirming.',
        });
        return;
      }
      const confirmation = await createBookingOrder({
        offerId: String(offerId),
        offer,
        travelers: Math.min(9, Math.max(1, Number(travelers || 1))),
        traveler,
        addCheckedBag: Boolean(addCheckedBag),
        confirmNewPrice: Boolean(confirmNewPrice),
        expectedTotalAmount:
          typeof expectedTotalAmount === 'number' ? expectedTotalAmount : undefined,
        simulateScenario,
      });
      res.json(confirmation);
    } catch (err) {
      if (err instanceof BookingProviderError) {
        res.status(err.httpStatus).json({
          code: err.code,
          error: err.message,
          previousTotal: err.previousTotal,
          updatedTotal: err.updatedTotal,
          updatedOffer: err.updatedOffer,
        });
        return;
      }
      res.status(500).json({
        code: 'BOOKING_FAILED',
        error: err instanceof Error ? err.message : 'Could not complete your booking.',
      });
    }
  });

  app.get('/api/booking/order/:orderId', async (req: Request, res: Response) => {
    try {
      const orderId = String(req.params.orderId || '').trim();
      if (!orderId) {
        res.status(400).json({ error: 'Order ID is required.' });
        return;
      }
      const order = await getBookingOrder(orderId);
      if (!order) {
        res.status(404).json({ error: 'Order summary was not found.' });
        return;
      }
      res.json(order);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Could not load booking order.',
      });
    }
  });

  app.post('/api/booking/confirm', async (req: Request, res: Response) => {
    try {
      const {
        offerId,
        offer,
        travelers,
        traveler,
        addCheckedBag,
        confirmNewPrice,
        expectedTotalAmount,
        simulateScenario,
      } = req.body ?? {};
      if (!offer || !offerId || !traveler?.fullName?.trim() || !traveler?.email?.trim()) {
        res.status(400).json({
          code: 'BOOKING_FAILED',
          error: 'Please enter the traveler name and email before confirming.',
        });
        return;
      }
      const confirmation = await confirmTestBooking({
        offerId: String(offerId),
        offer,
        travelers: Math.min(9, Math.max(1, Number(travelers || 1))),
        traveler,
        addCheckedBag: Boolean(addCheckedBag),
        confirmNewPrice: Boolean(confirmNewPrice),
        expectedTotalAmount:
          typeof expectedTotalAmount === 'number' ? expectedTotalAmount : undefined,
        simulateScenario,
      });
      res.json(confirmation);
    } catch (err) {
      if (err instanceof BookingProviderError) {
        res.status(err.httpStatus).json({
          code: err.code,
          error: err.message,
          previousTotal: err.previousTotal,
          updatedTotal: err.updatedTotal,
          updatedOffer: err.updatedOffer,
        });
        return;
      }
      res.status(500).json({
        code: 'BOOKING_FAILED',
        error: err instanceof Error ? err.message : 'Could not confirm test booking.',
      });
    }
  });

  // 0e. Real nearby hotels via Google Places API (New) lodging search (with honest sample fallback)
  app.post('/api/hotels/nearby', async (req: Request, res: Response) => {
    try {
      const { airport, isSample } = req.body ?? {};
      if (!airport || typeof airport.lat !== 'number' || typeof airport.lon !== 'number') {
        res.status(400).json({ error: 'Valid airport coordinates are required.' });
        return;
      }

      const cfg = getServerFlightDataConfig();
      const mapsKey = getMapsServerKey();
      const city = String(airport.city || airport.iata || 'the airport');
      const iata = String(airport.iata || 'APT').toUpperCase();

      if (Boolean(isSample) || cfg.dataMode === 'demo' || !mapsKey) {
        const checkedAt = new Date().toISOString();
        res.json({
          source: 'sample',
          checkedAt,
          hotels: [
            {
              id: `sample-hotel-${iata}-1`,
              name: `Terminal Walk Hotel ${iata}`,
              distanceKm: 0.5,
              distanceLabel: 'About 5 minutes walk from terminal',
              address: `${iata} Airport Terminal Area, ${city}`,
              rating: 4.3,
              hasShuttle: true,
              checkPriceUrl: `https://www.google.com/travel/hotels?q=${encodeURIComponent(
                `Hotels near ${iata} ${city}`
              )}`,
              notes:
                'Sample hotel entry. Ask for an itemized receipt (showing each charge) if the airline approves an overnight stay.',
              dataSource: 'sample',
            },
            {
              id: `sample-hotel-${iata}-2`,
              name: `Airport Perimeter Stay ${city}`,
              distanceKm: 2.3,
              distanceLabel: 'About 10 minutes by airport shuttle or taxi',
              address: `Near ${iata} Airport, ${city}`,
              rating: 4.1,
              hasShuttle: true,
              checkPriceUrl: `https://www.google.com/travel/hotels?q=${encodeURIComponent(
                `Hotels near ${iata} ${city}`
              )}`,
              notes:
                'Sample hotel entry. Check live room rates directly with the hotel before booking.',
              dataSource: 'sample',
            },
          ],
        });
        return;
      }

      const nearbyRes = await fetch(
        'https://places.googleapis.com/v1/places:searchNearby',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': mapsKey,
            'X-Goog-FieldMask': HOTEL_FIELD_MASK,
            'X-Goog-Maps-Solution-ID': MAPS_SOLUTION_ID,
          },
          body: JSON.stringify({
            includedTypes: ['lodging'],
            maxResultCount: 6,
            locationRestriction: {
              circle: {
                center: { latitude: airport.lat, longitude: airport.lon },
                radius: 8000,
              },
            },
          }),
        }
      );

      const nearbyData = await nearbyRes.json().catch(() => ({}));
      if (!nearbyRes.ok) {
        const errMsg = nearbyData?.error?.message || `Places API error (${nearbyRes.status})`;
        const isQuota =
          nearbyRes.status === 429 ||
          /RESOURCE_EXHAUSTED|OVER_QUERY_LIMIT|Quota/i.test(errMsg);
        res.status(isQuota ? 429 : nearbyRes.status).json({
          error: errMsg,
          quotaExceeded: isQuota,
        });
        return;
      }

      interface RawHotelPlace {
        id?: string;
        displayName?: { text?: string };
        formattedAddress?: string;
        location?: { latitude?: number; longitude?: number };
        rating?: number;
        userRatingCount?: number;
        googleMapsUri?: string;
        websiteUri?: string;
        photos?: Array<{ name?: string }>;
      }

      const places: RawHotelPlace[] = Array.isArray(nearbyData?.places)
        ? nearbyData.places
        : [];

      const hotels = places.slice(0, 5).map((p, idx) => {
        const name = p.displayName?.text || `Airport Hotel ${idx + 1}`;
        const lat = Number(p.location?.latitude ?? airport.lat);
        const lon = Number(p.location?.longitude ?? airport.lon);
        const distKm = haversineKm(airport.lat, airport.lon, lat, lon);
        const photoName = p.photos?.[0]?.name;
        const photoUrl =
          photoName && photoName.startsWith('places/')
            ? `/api/places/photo?name=${encodeURIComponent(photoName)}&maxWidthPx=600`
            : undefined;
        const mapsUrl =
          p.googleMapsUri ||
          `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
            `${name} ${p.formattedAddress || city}`
          )}`;
        const checkPriceUrl = p.websiteUri || mapsUrl;

        return {
          id: p.id || `gplace-hotel-${idx}`,
          name,
          distanceKm: distKm,
          distanceLabel:
            distKm < 1
              ? `About ${Math.max(0.2, distKm)} km from terminal`
              : `${distKm} km from ${iata} airport`,
          address: p.formattedAddress || `${city} Airport Area`,
          photoUrl,
          checkPriceUrl,
          googleMapsUri: mapsUrl,
          rating: Number(p.rating ?? 4.0),
          userRatingCount: Number(p.userRatingCount ?? 0),
          hasShuttle: distKm <= 5,
          notes:
            'Ask for a hotel voucher at the airline desk first, or save an itemized receipt if paying yourself.',
          dataSource: 'live' as const,
        };
      });

      res.json({
        source: 'live',
        checkedAt: new Date().toISOString(),
        hotels,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Could not load nearby hotels.',
      });
    }
  });

  // 1. Generate structured Game Plan (rebooking rank, stays/amenities, compensation reasoning, do-this-now checklist)
  app.post('/api/game-plan', async (req: Request, res: Response) => {
    try {
      const { bout, assessment, alternateFlights, nearbyHotels } = req.body ?? {};
      if (!bout || !assessment) {
        res.status(400).json({ error: 'Missing bout or assessment payload.' });
        return;
      }

      const inputFlights = Array.isArray(alternateFlights) ? alternateFlights : [];
      const inputHotels = Array.isArray(nearbyHotels) ? nearbyHotels : [];

      const ai = getAiClient();
      const prompt = `You are creating a calm, easy-to-read step-by-step plan ("What to do now") for a traveler whose flight has a problem. Write in short sentences and everyday words so older adults and first-time travelers can follow easily. No slang, no jokes, and no technical jargon without a quick explanation.

STRICT DATA RULE:
- Use only the data provided below.
- If something is not in the data (such as the reason for the delay, ticket prices, or seat counts), say you do not know. Never guess prices, seat odds, or schedules.
- Never invent new flights or hotels that are not in the provided lists.

TRAVELER & FLIGHT DETAILS:
- Airline & Flight: ${bout.airline} ${bout.flightNumber} (${bout.airlineCode})
- Date: ${bout.date}
- Route: ${bout.origin.iata} (${bout.origin.city}, ${bout.origin.country}) to ${bout.destination.iata} (${bout.destination.city}, ${bout.destination.country})
- Scheduled: ${bout.scheduledDeparture} to ${bout.scheduledArrival} (local airport times)
- Flight Status: ${bout.status}
- Effective Delay Length: ${assessment.delayMinutesUsed ?? bout.delayMinutes} minutes (measured from ${assessment.delayBasis || 'departure'})
- Reason Shared: ${bout.flightDataMeta?.rawReasonText || (bout.reason === 'unknown' ? 'Reason not given' : bout.reason)}
- Terminal & Gate: ${bout.terminal ? `Terminal ${bout.terminal}` : 'Terminal not listed'}, ${bout.gate ? `Gate ${bout.gate}` : 'Gate not listed'}
- Missed connecting flight: ${Boolean(bout.missedConnection)}
- Seat Class: ${bout.cabinClass}, Travelers: ${bout.passengers}
- Booking Code: ${bout.bookingReference || 'Not listed'}
- Flight Data Source: ${bout.flightDataMeta?.dataSource || (bout.isSample ? 'sample' : 'user-entered')}

RULES ENGINE CHECK:
- Rule: ${assessment.regulation}
- Qualifies: ${assessment.eligible} (Confidence: ${assessment.confidence})
- Estimated amount per person: ${assessment.currency} ${assessment.amountPerPassenger} (Total: ${assessment.currency} ${assessment.amount})
- Distance: ${assessment.distanceKm} km
- Reason: ${assessment.reasoning}
- Care at airport: ${JSON.stringify(assessment.dutyOfCare)}

OTHER FLIGHTS FROM SCHEDULE PROVIDER (DO NOT INVENT PRICES OR SEATS):
${JSON.stringify(inputFlights)}

NEARBY PLACES TO STAY FROM PROVIDER (DO NOT INVENT ROOM PRICES):
${JSON.stringify(inputHotels)}

INSTRUCTIONS:
1. Keep and rank ONLY the provided alternate flights (preserve exact id, airline, airlineCode, flightNumber, departureAirportIata, arrivalAirportIata, isNearbyAirport, departureTime, arrivalTime, durationMinutes, stops, stopAirports, isSameAirline, isPartner, checkPriceUrl, dataSource). Set tag strictly to one of: "Earliest", "Fewest stops", or "Same airline". Write a clear 1-sentence plain-English rationale using ONLY the schedule facts provided (mention if it leaves from a nearby airport or is the same/partner airline; never mention invented ticket prices or seat counts). If the provided list is empty, return an empty array.
2. Keep ONLY up to 3 hotels from the provided hotel list (preserve exact id, name, distanceKm, distanceLabel, address, photoUrl, checkPriceUrl, googleMapsUri, rating, userRatingCount, hasShuttle, dataSource). Never invent room prices. Write a brief helpful note (e.g. ask airline for a hotel voucher or save an itemized receipt).
3. Provide 2-3 helpful airport options (meal_voucher, lounge, rest) for ${bout.origin.iata}, written in everyday words.
4. Write "compensationReasoning": a calm, clear 2-4 sentence explanation in simple words of how ${assessment.regulation} applies to this trip, noting whether the delay time used is arrival or departure, and never inventing a reason if the reason is not given or different money amounts than the rules engine (${assessment.currency} ${assessment.amountPerPassenger} per person).
5. Write "doThisNow": 4 to 6 ordered, simple action steps written in warm, plain language. Each item needs id (e.g. "step-1"), step (short plain title), timeframe (e.g. "Right now", "At the airline desk", "Before you leave"), detail (one clear sentence explaining what to do), and urgent (boolean).`;

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              rebookOptions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    airline: { type: Type.STRING },
                    airlineCode: { type: Type.STRING },
                    flightNumber: { type: Type.STRING },
                    departureAirportIata: { type: Type.STRING },
                    arrivalAirportIata: { type: Type.STRING },
                    isNearbyAirport: { type: Type.BOOLEAN },
                    departureTime: { type: Type.STRING },
                    arrivalTime: { type: Type.STRING },
                    durationMinutes: { type: Type.NUMBER },
                    stops: { type: Type.NUMBER },
                    stopAirports: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    isSameAirline: { type: Type.BOOLEAN },
                    isPartner: { type: Type.BOOLEAN },
                    tag: { type: Type.STRING },
                    checkPriceUrl: { type: Type.STRING },
                    rationale: { type: Type.STRING },
                    dataSource: { type: Type.STRING },
                  },
                  required: [
                    'id',
                    'airline',
                    'flightNumber',
                    'departureTime',
                    'arrivalTime',
                    'durationMinutes',
                    'stops',
                    'stopAirports',
                    'tag',
                    'checkPriceUrl',
                    'rationale',
                  ],
                },
              },
              hotels: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    name: { type: Type.STRING },
                    distanceKm: { type: Type.NUMBER },
                    distanceLabel: { type: Type.STRING },
                    address: { type: Type.STRING },
                    photoUrl: { type: Type.STRING },
                    checkPriceUrl: { type: Type.STRING },
                    googleMapsUri: { type: Type.STRING },
                    rating: { type: Type.NUMBER },
                    userRatingCount: { type: Type.NUMBER },
                    hasShuttle: { type: Type.BOOLEAN },
                    notes: { type: Type.STRING },
                    dataSource: { type: Type.STRING },
                  },
                  required: [
                    'id',
                    'name',
                    'distanceKm',
                    'distanceLabel',
                    'rating',
                    'hasShuttle',
                    'notes',
                  ],
                },
              },
              amenities: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: { type: Type.STRING },
                    title: { type: Type.STRING },
                    details: { type: Type.STRING },
                  },
                  required: ['type', 'title', 'details'],
                },
              },
              compensationReasoning: { type: Type.STRING },
              doThisNow: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    step: { type: Type.STRING },
                    timeframe: { type: Type.STRING },
                    detail: { type: Type.STRING },
                    urgent: { type: Type.BOOLEAN },
                  },
                  required: ['id', 'step', 'timeframe', 'detail', 'urgent'],
                },
              },
            },
            required: [
              'rebookOptions',
              'hotels',
              'amenities',
              'compensationReasoning',
              'doThisNow',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());

      // Re-attach canonical URLs, photos, and metadata from verified provider records
      const flightMap = new Map(inputFlights.map((f: { id: string }) => [f.id, f]));
      const hotelMap = new Map(inputHotels.map((h: { id: string }) => [h.id, h]));

      const sanitizedRebooks = Array.isArray(parsed.rebookOptions)
        ? parsed.rebookOptions
            .filter((opt: { id?: string }) => !flightMap.size || flightMap.has(String(opt.id)))
            .map((opt: Record<string, unknown>) => {
              const origOpt = (flightMap.get(String(opt.id)) || {}) as Record<string, unknown>;
              const validTag =
                opt.tag === 'Earliest' ||
                opt.tag === 'Fewest stops' ||
                opt.tag === 'Same airline'
                  ? opt.tag
                  : origOpt.tag || 'Fewest stops';
              return {
                ...origOpt,
                ...opt,
                tag: validTag,
                checkPriceUrl:
                  (typeof origOpt.checkPriceUrl === 'string' && origOpt.checkPriceUrl) ||
                  (typeof opt.checkPriceUrl === 'string' && opt.checkPriceUrl) ||
                  'https://www.google.com/travel/flights',
                dataSource: origOpt.dataSource || opt.dataSource || 'sample',
              };
            })
        : [];

      const sanitizedHotels = Array.isArray(parsed.hotels)
        ? parsed.hotels
            .filter((h: { id?: string }) => !hotelMap.size || hotelMap.has(String(h.id)))
            .map((h: Record<string, unknown>) => {
              const origHotel = (hotelMap.get(String(h.id)) || {}) as Record<string, unknown>;
              return {
                ...origHotel,
                ...h,
                photoUrl: origHotel.photoUrl || h.photoUrl,
                checkPriceUrl: origHotel.checkPriceUrl || h.checkPriceUrl,
                googleMapsUri: origHotel.googleMapsUri || h.googleMapsUri,
                address: origHotel.address || h.address,
                dataSource: origHotel.dataSource || h.dataSource || 'sample',
              };
            })
        : [];

      res.json({
        generatedAt: new Date().toISOString(),
        ...parsed,
        rebookOptions: sanitizedRebooks,
        hotels: sanitizedHotels,
      });
    } catch (err) {
      const payload = getApiErrorPayload(err);
      res.status(payload.status).json({ error: payload.message });
    }
  });

  // 2. Generate formal Claim Letter (structured JSON: subject + body, zero humor)
  app.post('/api/claim-letter', async (req: Request, res: Response) => {
    try {
      const { bout, assessment, receipts } = req.body ?? {};
      if (!bout || !assessment) {
        res.status(400).json({ error: 'Missing bout or assessment payload.' });
        return;
      }

      const ai = getAiClient();
      const receiptsList = Array.isArray(receipts) ? receipts : [];
      const receiptTotals = receiptsList.reduce(
        (acc: Record<string, number>, r: { currency?: string; amount?: number }) => {
          const cur = r.currency || assessment.currency || 'USD';
          acc[cur] = (acc[cur] || 0) + Number(r.amount || 0);
          return acc;
        },
        {}
      );

      const dataSourceLabel = bout.flightDataMeta?.dataSource
        ? `${bout.flightDataMeta.dataSource === 'live' ? 'Live flight status' : bout.flightDataMeta.dataSource === 'cached' ? 'Last known flight status' : 'Sample trip data'} (${bout.flightDataMeta.providerName || 'Flight Club'})`
        : bout.isSample
          ? 'Sample trip data'
          : 'Traveler-entered flight details';
      const lastCheckedLabel =
        bout.flightDataMeta?.lastCheckedAt || bout.updatedAt || new Date().toISOString();
      const reasonDisplay =
        bout.flightDataMeta?.rawReasonText ||
        (bout.reason && bout.reason !== 'unknown'
          ? bout.reason
          : 'Reason not given by airline');

      const prompt = `Write a polite, clear, professional letter asking an airline for money owed or to pay back travel receipts. Keep the language plain, respectful, and easy for any traveler to read. Zero jokes and zero slang.

STRICT DATA RULE:
- Use only the facts provided below.
- If the reason for the delay or cancellation is not listed ("Reason not given by airline"), state clearly that the airline has not provided a written reason yet — never guess a reason.
- Include a short reference note in the letter showing the Flight Data Source and Time Last Checked below.

DETAILS:
- Traveler Name: ${bout.passengerName || '[Your Full Name]'}
- Traveler Email: ${bout.passengerEmail || '[Your Email]'}
- Booking Code: ${bout.bookingReference || '[Booking Code]'}
- Airline: ${bout.airline} (${bout.airlineCode})
- Flight Number & Date: ${bout.flightNumber} on ${bout.date}
- Route: ${bout.origin.name} (${bout.origin.iata}) to ${bout.destination.name} (${bout.destination.iata})
- Scheduled Times (local): ${bout.scheduledDeparture} to ${bout.scheduledArrival}
- Estimated / Actual Times (local): ${bout.newDeparture || bout.scheduledDeparture} to ${bout.newArrival || bout.scheduledArrival}
- Flight Problem: ${bout.status}
- Delay Length Used: ${assessment.delayMinutesUsed ?? bout.delayMinutes} minutes (${assessment.delayBasis || 'departure'} time)
- Reason Given: ${reasonDisplay}
- Flight Data Source: ${dataSourceLabel}
- Time Last Checked: ${lastCheckedLabel}
- Number of Travelers: ${bout.passengers}
- Travel Rule: ${assessment.regulation}
- Estimated Money Owed: ${assessment.amount > 0 ? `${assessment.currency} ${assessment.amount} (${assessment.currency} ${assessment.amountPerPassenger} x ${bout.passengers})` : 'Ticket refund or documented receipt payback only'}
- Saved Receipts: ${JSON.stringify(receiptsList)}
- Receipt Totals by Currency: ${JSON.stringify(receiptTotals)}
- Time Limit Note: ${assessment.deadline}

REQUIREMENTS:
- Return JSON with "subject" and "body".
- "subject" should be short and clear with the flight number, date, booking code, and rule name.
- "body" should include: polite greeting, clear facts of the trip, the flight data source and time last checked, mention of ${assessment.regulation}, a clear list of receipts (or a placeholder bracket note if no receipts are saved yet), the exact total amount requested, a polite request for a reply within 14 days, and a clean closing signature with the traveler's details.`;

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              subject: { type: Type.STRING },
              body: { type: Type.STRING },
            },
            required: ['subject', 'body'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const payload = getApiErrorPayload(err);
      res.status(payload.status).json({ error: payload.message });
    }
  });

  // 3. Streaming chat with Gerald (SSE)
  app.post('/api/gerald-chat', async (req: Request, res: Response) => {
    try {
      const { message, history, bout, assessment, receipts } = req.body ?? {};
      if (!message || typeof message !== 'string') {
        res.status(400).json({ error: 'Message is required.' });
        return;
      }

      const ai = getAiClient();

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      const contextBlock = bout
        ? `CURRENT TRIP DETAILS (STRICTLY USE ONLY THESE FACTS — NEVER GUESS REASON, PRICES, OR SEATS):
- Flight: ${bout.airline} ${bout.flightNumber} on ${bout.date} (${bout.isSample ? 'Sample data' : bout.flightDataMeta?.dataSource || 'User entered'}, last checked: ${bout.flightDataMeta?.lastCheckedAt || bout.updatedAt || 'unknown'})
- Route: ${bout.origin?.iata} (${bout.origin?.city}) to ${bout.destination?.iata} (${bout.destination?.city})
- Scheduled local times: ${bout.scheduledDeparture} to ${bout.scheduledArrival}
- Revised/estimated local times: ${bout.newDeparture || 'not listed'} to ${bout.newArrival || 'not listed'}
- Terminal & Gate: ${bout.terminal ? `Terminal ${bout.terminal}` : 'not listed'}, ${bout.gate ? `Gate ${bout.gate}` : 'not listed'}
- Status: ${bout.status}, Effective Delay: ${assessment?.delayMinutesUsed ?? bout.delayMinutes} minutes (${assessment?.delayBasis || bout.flightDataMeta?.delayBasis || 'departure'}), Arrival delay: ${bout.arrivalDelayMinutes ?? 'unknown'}m, Departure delay: ${bout.departureDelayMinutes ?? 'unknown'}m
- Reason shared: ${bout.flightDataMeta?.rawReasonText || (bout.reason === 'unknown' ? 'Reason not given' : bout.reason)}
- Missed connecting flight: ${Boolean(bout.missedConnection)}${bout.flightDataMeta?.missedConnectionDetail ? ` (${bout.flightDataMeta.missedConnectionDetail})` : ''}
- Booking code: ${bout.bookingReference || 'not listed'}, Travelers: ${bout.passengers}, Seat class: ${bout.cabinClass}
- Rules check: ${assessment ? `${assessment.regulation} | Qualifies: ${assessment.eligible} (${assessment.confidence}) | Estimated amount: ${assessment.currency} ${assessment.amount} total | Summary: ${assessment.reasoning}` : 'Not checked yet'}
- Plan ready: ${bout.gamePlan ? `Yes (${bout.gamePlan.rebookOptions?.length || 0} scheduled other flights, ${bout.gamePlan.hotels?.length || 0} nearby hotels; prices and open seats are NOT provided and must be checked with the airline)` : 'Not generated yet'}
- Saved receipts count: ${Array.isArray(receipts) ? receipts.length : 0}`
        : 'No specific trip selected yet. If asked about specific flight prices, seat counts, or delay reasons you do not have, say you do not know.';

      const priorTurns = Array.isArray(history)
        ? history.slice(-10).map((m: { role: string; text: string }) => ({
            role: m.role === 'model' ? 'model' : 'user',
            parts: [{ text: String(m.text || '') }],
          }))
        : [];

      const contents = [
        {
          role: 'user',
          parts: [{ text: `Trip information for this chat:\n${contextBlock}` }],
        },
        {
          role: 'model',
          parts: [
            {
              text: 'Thank you. I will use only the flight details, rules check, and saved receipts provided and tell you clearly if anything like the delay reason, price, or seat count is not in the data.',
            },
          ],
        },
        ...priorTurns,
        {
          role: 'user',
          parts: [{ text: message }],
        },
      ];

      const stream = await ai.models.generateContentStream({
        model: MODEL,
        contents,
        config: {
          systemInstruction: GERALD_SYSTEM_PROMPT,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      for await (const chunk of stream) {
        const text = chunk.text;
        if (text) {
          res.write(`data: ${JSON.stringify({ text })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (err) {
      const payload = getApiErrorPayload(err);
      if (!res.headersSent) {
        res.status(payload.status).json({ error: payload.message });
      } else {
        res.write(`data: ${JSON.stringify({ error: payload.message })}\n\n`);
        res.end();
      }
    }
  });

  // 4. Google Places API (New) nearby + text search proxy
  app.post('/api/places/search', async (req: Request, res: Response) => {
    const mapsKey = getMapsServerKey();
    if (!mapsKey) {
      res.status(503).json({
        error: 'Google Maps API key is not configured on the server.',
      });
      return;
    }

    try {
      const { airport, radiusMeters = 22000 } = req.body ?? {};
      if (!airport || typeof airport.lat !== 'number' || typeof airport.lon !== 'number') {
        res.status(400).json({ error: 'Valid airport coordinates are required.' });
        return;
      }

      const clampedRadius = Math.min(50000, Math.max(1000, Number(radiusMeters) || 22000));
      const nearbyRes = await fetch(
        'https://places.googleapis.com/v1/places:searchNearby',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': mapsKey,
            'X-Goog-FieldMask': PLACES_FIELD_MASK,
            'X-Goog-Maps-Solution-ID': MAPS_SOLUTION_ID,
          },
          body: JSON.stringify({
            includedTypes: [
              'cafe',
              'bakery',
              'restaurant',
              'park',
              'museum',
              'tourist_attraction',
              'market',
            ],
            maxResultCount: 15,
            locationRestriction: {
              circle: {
                center: { latitude: airport.lat, longitude: airport.lon },
                radius: clampedRadius,
              },
            },
          }),
        }
      );

      const nearbyData = await nearbyRes.json().catch(() => ({}));
      if (!nearbyRes.ok) {
        const errMsg = nearbyData?.error?.message || `Places API error (${nearbyRes.status})`;
        const isQuota =
          nearbyRes.status === 429 ||
          /RESOURCE_EXHAUSTED|OVER_QUERY_LIMIT|Quota/i.test(errMsg);
        res.status(isQuota ? 429 : nearbyRes.status).json({
          error: errMsg,
          quotaExceeded: isQuota,
        });
        return;
      }

      let rawPlaces: RawGooglePlace[] = Array.isArray(nearbyData?.places)
        ? nearbyData.places
        : [];

      // If airport is remote and Nearby Search returned fewer than 5 places, supplement with Text Search
      if (rawPlaces.length < 5 && airport.city) {
        const textRes = await fetch(
          'https://places.googleapis.com/v1/places:searchText',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Goog-Api-Key': mapsKey,
              'X-Goog-FieldMask': PLACES_FIELD_MASK,
              'X-Goog-Maps-Solution-ID': MAPS_SOLUTION_ID,
            },
            body: JSON.stringify({
              textQuery: `cafes parks museums markets in ${airport.city}`,
              pageSize: 12,
              locationBias: {
                circle: {
                  center: { latitude: airport.lat, longitude: airport.lon },
                  radius: 38000.0,
                },
              },
            }),
          }
        );

        if (textRes.ok) {
          const textData = await textRes.json().catch(() => ({}));
          if (Array.isArray(textData?.places)) {
            const seen = new Set(rawPlaces.map((p) => p.id));
            for (const p of textData.places as RawGooglePlace[]) {
              if (p.id && !seen.has(p.id)) {
                rawPlaces.push(p);
                seen.add(p.id);
              }
            }
          }
        }
      }

      const normalized = rawPlaces
        .filter((p) => p.location?.latitude != null && p.location?.longitude != null)
        .map(normalizeGooglePlace);

      res.json({ places: normalized });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to search nearby places.',
      });
    }
  });

  // 5. Place Details (New) proxy
  app.get('/api/places/details/:placeId', async (req: Request, res: Response) => {
    const mapsKey = getMapsServerKey();
    if (!mapsKey) {
      res.status(503).json({ error: 'Google Maps API key is not configured.' });
      return;
    }

    const placeId = String(req.params.placeId || '').trim();
    if (!/^[A-Za-z0-9_-]{6,120}$/.test(placeId)) {
      res.status(400).json({ error: 'Invalid Place ID.' });
      return;
    }

    try {
      const detailMask = PLACES_FIELD_MASK.replace(/places\./g, '');
      const detailRes = await fetch(
        `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`,
        {
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': mapsKey,
            'X-Goog-FieldMask': detailMask,
            'X-Goog-Maps-Solution-ID': MAPS_SOLUTION_ID,
          },
        }
      );

      const detailData = await detailRes.json().catch(() => ({}));
      if (!detailRes.ok) {
        const errMsg = detailData?.error?.message || 'Place details error.';
        const isQuota =
          detailRes.status === 429 ||
          /RESOURCE_EXHAUSTED|OVER_QUERY_LIMIT/i.test(errMsg);
        res.status(isQuota ? 429 : detailRes.status).json({
          error: errMsg,
          quotaExceeded: isQuota,
        });
        return;
      }

      res.json({ place: normalizeGooglePlace(detailData as RawGooglePlace) });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to fetch place details.',
      });
    }
  });

  // 6. Place Photos (New) proxy
  app.get('/api/places/photo', async (req: Request, res: Response) => {
    const mapsKey = getMapsServerKey();
    if (!mapsKey) {
      res.status(503).send('Google Maps API key not configured.');
      return;
    }

    const name = String(req.query.name || '').trim();
    if (!/^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/.test(name)) {
      res.status(400).send('Invalid photo resource name.');
      return;
    }

    const maxWidthPx = Math.min(
      1600,
      Math.max(200, Number(req.query.maxWidthPx) || 900)
    );

    try {
      const mediaRes = await fetch(
        `https://places.googleapis.com/v1/${name}/media?maxWidthPx=${maxWidthPx}`,
        {
          headers: {
            'X-Goog-Api-Key': mapsKey,
            'X-Goog-Maps-Solution-ID': MAPS_SOLUTION_ID,
          },
          redirect: 'follow',
        }
      );

      if (!mediaRes.ok) {
        res.status(mediaRes.status).send('Photo unavailable.');
        return;
      }

      const contentType = mediaRes.headers.get('content-type') || 'image/jpeg';
      const arrayBuffer = await mediaRes.arrayBuffer();
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'private, max-age=1800');
      res.send(Buffer.from(arrayBuffer));
    } catch {
      res.status(502).send('Failed to retrieve place photo.');
    }
  });

  // 7. Google Routes API computeRouteMatrix proxy
  app.post('/api/routes/matrix', async (req: Request, res: Response) => {
    const mapsKey = getMapsServerKey();
    if (!mapsKey) {
      res.status(503).json({
        error: 'Google Maps API key is not configured on the server.',
      });
      return;
    }

    try {
      const { origins = [], destinations = [], mode = 'TRANSIT' } = req.body ?? {};
      if (!Array.isArray(origins) || !Array.isArray(destinations) || origins.length === 0 || destinations.length === 0) {
        res.status(400).json({ error: 'Origins and destinations are required.' });
        return;
      }

      // Cap elements within TRANSIT limit (100 elements)
      const cappedOrigins = origins.slice(0, 10);
      const cappedDestinations = destinations.slice(0, 10);
      const travelMode = mode === 'DRIVE' ? 'DRIVE' : 'TRANSIT';

      const bodyPayload: Record<string, unknown> = {
        origins: cappedOrigins.map((o: { lat: number; lon: number }) => ({
          waypoint: {
            location: {
              latLng: { latitude: o.lat, longitude: o.lon },
            },
          },
        })),
        destinations: cappedDestinations.map((d: { lat: number; lon: number }) => ({
          waypoint: {
            location: {
              latLng: { latitude: d.lat, longitude: d.lon },
            },
          },
        })),
        travelMode,
      };

      if (travelMode === 'DRIVE') {
        bodyPayload.routingPreference = 'TRAFFIC_AWARE';
      }

      const matrixRes = await fetch(
        'https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': mapsKey,
            'X-Goog-FieldMask':
              'originIndex,destinationIndex,duration,distanceMeters,status,condition',
            'X-Goog-Maps-Solution-ID': MAPS_SOLUTION_ID,
          },
          body: JSON.stringify(bodyPayload),
        }
      );

      const matrixData = await matrixRes.json().catch(() => null);
      if (!matrixRes.ok || !Array.isArray(matrixData)) {
        const errMsg =
          matrixData?.error?.message || `Routes API error (${matrixRes.status})`;
        const isQuota =
          matrixRes.status === 429 ||
          /RESOURCE_EXHAUSTED|OVER_QUERY_LIMIT/i.test(errMsg);
        res.status(isQuota ? 429 : matrixRes.status).json({
          error: errMsg,
          quotaExceeded: isQuota,
        });
        return;
      }

      const estimates = [];
      for (const el of matrixData) {
        const oIdx = Number(el.originIndex);
        const dIdx = Number(el.destinationIndex);
        const origin = cappedOrigins[oIdx];
        const dest = cappedDestinations[dIdx];
        if (!origin || !dest || el.condition !== 'ROUTE_EXISTS') continue;

        const secs = parseInt(String(el.duration || '0s'), 10) || 0;
        const distM = Number(el.distanceMeters || 0);
        estimates.push({
          originId: String(origin.id),
          destinationId: String(dest.id),
          durationMinutes: Math.max(3, Math.round(secs / 60)),
          distanceKm: Number((distM / 1000).toFixed(1)),
          mode: travelMode,
          isEstimateFallback: false,
        });
      }

      res.json({ estimates });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to compute route matrix.',
      });
    }
  });

  // 8. Gemini structured JSON descriptions for code-computed Killing Time stops
  app.post('/api/killing-time', async (req: Request, res: Response) => {
    try {
      const { bout, airport, tier, filters, window, stops } = req.body ?? {};
      if (!airport || !Array.isArray(stops) || stops.length === 0) {
        res.status(400).json({ error: 'Airport and scheduled stops are required.' });
        return;
      }

      const ai = getAiClient();
      const prompt = `You are writing calm, clear, easy-to-read descriptions for nearby places a traveler can visit while waiting for a delayed flight ("Things to do nearby").

STRICT DATA RULES:
- All stops, arrival/departure times, lengths of visit, travel times, ratings, and price labels were already computed by code.
- NEVER invent new places, change any times or durations, or guess opening hours or prices.
- Only describe the exact places listed below using their real information.
- Write short sentences in everyday words. Zero slang, zero jokes, and clear timing advice.

TRIP DETAILS:
- Flight: ${bout?.airline || ''} ${bout?.flightNumber || ''} (${bout?.status || 'delayed'})
- Current Airport: ${airport.iata} (${airport.name}, ${airport.city})
- Outing Type: ${tier}
- Preferences: ${Array.isArray(filters) && filters.length > 0 ? filters.join(', ') : 'Balanced'}
- Free Time Outside Airport: ${window?.usableMinutes ?? 0} minutes (Be back at the airport by ${window?.backAtAirportByHHMM ?? ''} local time)

ORDERED STOPS (DO NOT ADD OR REMOVE):
${JSON.stringify(stops, null, 2)}

OUTPUT:
- "orderRationale": 1-2 plain sentences explaining why this order fits comfortably in the time available.
- "stops": array matching each stop's exact "placeId", with:
  - "description": 1-2 short, helpful sentences describing what the traveler can enjoy there during their visit, based strictly on its real details.
  - "highlight": short 4-8 word summary (for example, "Quiet cafe 15 minutes from airport").`;

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              orderRationale: { type: Type.STRING },
              stops: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    placeId: { type: Type.STRING },
                    description: { type: Type.STRING },
                    highlight: { type: Type.STRING },
                  },
                  required: ['placeId', 'description', 'highlight'],
                },
              },
            },
            required: ['orderRationale', 'stops'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const payload = getApiErrorPayload(err);
      res.status(payload.status).json({ error: payload.message });
    }
  });

  // 9. Simplify an AI response into even shorter, easier everyday sentences
  app.post('/api/simplify', async (req: Request, res: Response) => {
    try {
      const { text } = req.body ?? {};
      if (!text || typeof text !== 'string') {
        res.status(400).json({ error: 'Text to simplify is required.' });
        return;
      }

      const ai = getAiClient();
      const prompt = `Rewrite the travel help message below so an older adult or someone who rarely flies can understand it effortlessly.
Rules:
- Use very short sentences (8 to 14 words each) and everyday words.
- Use numbered steps if there are actions to take.
- Explain any airline or legal word in brackets if needed.
- Keep all money amounts, times, and safety warnings accurate. Never add jokes or emojis.

ORIGINAL MESSAGE:
${text}`;

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      res.json({ simplified: (response.text ?? '').trim() || text });
    } catch (err) {
      const payload = getApiErrorPayload(err);
      res.status(payload.status).json({ error: payload.message });
    }
  });

  // Vite middleware in dev; static dist serving in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Flight Club server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
