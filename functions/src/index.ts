import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret, defineString } from 'firebase-functions/params';

initializeApp();

// Stored strictly in Firebase Secret Manager — never shipped to browser bundles.
const DUFFEL_ACCESS_TOKEN = defineSecret('DUFFEL_ACCESS_TOKEN');
const BOOKING_DATA_MODE = defineString('BOOKING_DATA_MODE', {
  default: 'test',
});

const DUFFEL_BASE_URL = 'https://api.duffel.com';
const DUFFEL_VERSION = 'v2';

type DataMode = 'mock' | 'test' | 'live';

function resolveDataMode(): DataMode {
  const raw = (BOOKING_DATA_MODE.value() || '').trim().toLowerCase();
  if (raw === 'mock' || raw === 'test' || raw === 'live') return raw;
  return 'test';
}

async function verifyBearerUser(authHeader?: string): Promise<string | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) return null;
  try {
    const decoded = await getAuth().verifyIdToken(idToken);
    return decoded.uid;
  } catch {
    return null;
  }
}

async function duffelFetch<T>(
  token: string,
  path: string,
  init?: RequestInit
): Promise<{ ok: boolean; status: number; data: T }> {
  const res = await fetch(`${DUFFEL_BASE_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Duffel-Version': DUFFEL_VERSION,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(init?.headers || {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as T;
  return { ok: res.ok, status: res.status, data };
}

/**
 * Cloud Functions Duffel Proxy:
 * - Supports actions: "searchFlights", "getOffer", "createOrder", "getOrder", "getSeatMaps"
 * - Reads DUFFEL_ACCESS_TOKEN strictly from Firebase Secret Manager
 * - Enforces test-mode safety so duffel_test_ or test mode never charges real cards
 */
export const bookingProxy = onRequest(
  {
    cors: true,
    secrets: [DUFFEL_ACCESS_TOKEN],
    region: 'us-central1',
  },
  async (req, res) => {
    if (req.method !== 'POST' && req.method !== 'GET') {
      res.status(405).json({ error: 'Method not allowed.' });
      return;
    }

    const mode = resolveDataMode();
    const token = DUFFEL_ACCESS_TOKEN.value()?.trim() || '';
    const action = String(
      (req.body && req.body.action) || req.query.action || ''
    ).trim();

    if (!token) {
      res.status(503).json({
        code: 'BOOKING_FAILED',
        error: 'Duffel API token is not set in Firebase Secret Manager.',
      });
      return;
    }

    if (mode === 'test' && token.startsWith('duffel_live_')) {
      res.status(403).json({
        code: 'BOOKING_FAILED',
        error: 'Safety block: Test mode cannot run with a live Duffel key.',
      });
      return;
    }

    try {
      if (action === 'searchFlights') {
        const { originIata, destinationIata, date, travelers } = req.body ?? {};
        const count = Math.min(9, Math.max(1, Number(travelers || 1)));
        const passengers = Array.from({ length: count }, () => ({ type: 'adult' }));
        const out = await duffelFetch(
          token,
          '/air/offer_requests?return_offers=true',
          {
            method: 'POST',
            body: JSON.stringify({
              data: {
                slices: [
                  {
                    origin: String(originIata || '').toUpperCase(),
                    destination: String(destinationIata || '').toUpperCase(),
                    departure_date: String(date || ''),
                  },
                ],
                passengers,
                cabin_class: 'economy',
              },
            }),
          }
        );
        res.status(out.status).json(out.data);
        return;
      }

      if (action === 'getOffer') {
        const offerId = String(req.body?.offerId || req.query.offerId || '').trim();
        if (!offerId) {
          res.status(400).json({ error: 'offerId is required.' });
          return;
        }
        const out = await duffelFetch(token, `/air/offers/${encodeURIComponent(offerId)}`);
        res.status(out.status).json(out.data);
        return;
      }

      if (action === 'getSeatMaps') {
        const offerId = String(req.body?.offerId || req.query.offerId || '').trim();
        if (!offerId) {
          res.status(400).json({ error: 'offerId is required.' });
          return;
        }
        const out = await duffelFetch(
          token,
          `/air/seat_maps?offer_id=${encodeURIComponent(offerId)}`
        );
        res.status(out.status).json(out.data);
        return;
      }

      if (action === 'createOrder') {
        const uid = await verifyBearerUser(req.headers.authorization);
        if (!uid) {
          res.status(401).json({
            code: 'BOOKING_FAILED',
            error: 'Please sign in before placing an airline order.',
          });
          return;
        }

        if (mode === 'test' && !token.startsWith('duffel_test_')) {
          res.status(403).json({
            code: 'BOOKING_FAILED',
            error: 'Test mode requires a duffel_test_ token.',
          });
          return;
        }

        const { offerId, passengers, totalAmount, currency } = req.body ?? {};
        const out = await duffelFetch(token, '/air/orders', {
          method: 'POST',
          body: JSON.stringify({
            data: {
              type: 'instant',
              selected_offers: [offerId],
              payments: [
                {
                  type: 'balance',
                  currency: String(currency || 'USD'),
                  amount: String(totalAmount || '0'),
                },
              ],
              passengers,
            },
          }),
        });
        res.status(out.status).json(out.data);
        return;
      }

      if (action === 'getOrder') {
        const uid = await verifyBearerUser(req.headers.authorization);
        if (!uid) {
          res.status(401).json({ error: 'Sign in required.' });
          return;
        }
        const orderId = String(req.body?.orderId || req.query.orderId || '').trim();
        if (!orderId) {
          res.status(400).json({ error: 'orderId is required.' });
          return;
        }
        const out = await duffelFetch(token, `/air/orders/${encodeURIComponent(orderId)}`);
        res.status(out.status).json(out.data);
        return;
      }

      res.status(400).json({ error: 'Unknown bookingProxy action.' });
    } catch (err) {
      res.status(500).json({
        code: 'BOOKING_FAILED',
        error: err instanceof Error ? err.message : 'Booking proxy error.',
      });
    }
  }
);
