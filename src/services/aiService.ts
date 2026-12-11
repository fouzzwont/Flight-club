import { AppError, toUserErrorMessage } from '../lib/errors';
import {
  ClaimLetterResponseSchema,
  GamePlanResponseSchema,
  KillingTimeEnrichmentResponseSchema,
} from '../lib/schemas';
import {
  Airport,
  AlternateFlight,
  Bout,
  ChatMessage,
  CompensationAssessment,
  GamePlan,
  HotelOption,
  ItineraryStop,
  KillingTimeFilter,
  KillingTimeTier,
  Receipt,
  UsableWindowResult,
} from '../types/flightClub';

export async function generateGamePlanApi(params: {
  bout: Bout;
  assessment: CompensationAssessment;
  alternateFlights: AlternateFlight[];
  nearbyHotels: HotelOption[];
  rebookSource?: 'live' | 'sample' | 'cached';
  hotelsSource?: 'live' | 'sample' | 'cached';
  rebookCheckedAt?: string;
  hotelsCheckedAt?: string;
}): Promise<GamePlan> {
  try {
    const res = await fetch('/api/game-plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bout: params.bout,
        assessment: params.assessment,
        alternateFlights: params.alternateFlights,
        nearbyHotels: params.nearbyHotels,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new AppError(
        data?.error || 'Could not put your plan together right now. Please try again.',
        'API_GAME_PLAN_ERROR'
      );
    }

    const validated = GamePlanResponseSchema.safeParse(data);
    if (!validated.success) {
      throw new AppError(
        'We received an unexpected answer while creating your steps. Please try again.',
        'SCHEMA_VALIDATION_ERROR'
      );
    }
    return {
      ...validated.data,
      rebookSource: params.rebookSource ?? validated.data.rebookSource,
      hotelsSource: params.hotelsSource ?? validated.data.hotelsSource,
      rebookCheckedAt: params.rebookCheckedAt ?? validated.data.generatedAt,
      hotelsCheckedAt: params.hotelsCheckedAt ?? validated.data.generatedAt,
    };
  } catch (err) {
    throw new AppError(toUserErrorMessage(err), 'GAME_PLAN_FAILED');
  }
}

export async function generateClaimLetterApi(params: {
  bout: Bout;
  assessment: CompensationAssessment;
  receipts: Receipt[];
}): Promise<{ subject: string; body: string }> {
  try {
    const res = await fetch('/api/claim-letter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new AppError(
        data?.error || 'Could not write the letter right now. Please try again.',
        'API_CLAIM_ERROR'
      );
    }

    const validated = ClaimLetterResponseSchema.safeParse(data);
    if (!validated.success) {
      throw new AppError(
        'The letter format was unexpected. Please try again.',
        'SCHEMA_VALIDATION_ERROR'
      );
    }
    return validated.data;
  } catch (err) {
    throw new AppError(toUserErrorMessage(err), 'CLAIM_LETTER_FAILED');
  }
}

export async function generateKillingTimeDescriptionsApi(params: {
  bout: Bout;
  airport: Airport;
  tier: KillingTimeTier;
  filters: KillingTimeFilter[];
  window: UsableWindowResult;
  stops: ItineraryStop[];
}): Promise<{
  orderRationale: string;
  stops: Array<{ placeId: string; description: string; highlight: string }>;
}> {
  const res = await fetch('/api/killing-time', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      bout: {
        flightNumber: params.bout.flightNumber,
        airline: params.bout.airline,
        status: params.bout.status,
      },
      airport: params.airport,
      tier: params.tier,
      filters: params.filters,
      window: params.window,
      stops: params.stops.map((s) => ({
        order: s.order,
        placeId: s.place.id,
        name: s.place.name,
        category: s.place.primaryCategory,
        address: s.place.address,
        rating: s.place.rating,
        userRatingCount: s.place.userRatingCount,
        costLabel: s.costLabel,
        arrivalHHMM: s.arrivalHHMM,
        departureHHMM: s.departureHHMM,
        durationMinutes: s.durationMinutes,
        travelFromPrevMinutes: s.travelFromPrevMinutes,
        summaryHint: s.place.summaryHint,
      })),
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new AppError(
      data?.error || 'Could not write place descriptions right now.',
      'API_KILLING_TIME_ERROR'
    );
  }

  const validated = KillingTimeEnrichmentResponseSchema.safeParse(data);
  if (!validated.success) {
    throw new AppError(
      'Received an unexpected format for nearby places.',
      'SCHEMA_VALIDATION_ERROR'
    );
  }
  return validated.data;
}

export async function streamGeraldChatApi(params: {
  message: string;
  history: ChatMessage[];
  bout: Bout;
  assessment: CompensationAssessment;
  receipts: Receipt[];
  onChunk: (chunkText: string) => void;
}): Promise<void> {
  const res = await fetch('/api/gerald-chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: params.message,
      history: params.history,
      bout: params.bout,
      assessment: params.assessment,
      receipts: params.receipts,
    }),
  });

  if (!res.ok) {
    let errMsg = 'Help could not connect right now. Please try again.';
    try {
      const errData = await res.json();
      if (errData?.error) errMsg = errData.error;
    } catch {
      // ignore json parse failure
    }
    throw new AppError(errMsg, 'CHAT_ERROR');
  }

  const reader = res.body?.getReader();
  if (!reader) {
    throw new AppError(
      'Live answers are not supported in this browser.',
      'STREAM_UNAVAILABLE'
    );
  }

  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const jsonStr = trimmed.slice(5).trim();
      if (!jsonStr) continue;
      const evt = JSON.parse(jsonStr) as {
        text?: string;
        done?: boolean;
        error?: string;
      };
      if (evt.error) {
        throw new AppError(evt.error, 'CHAT_STREAM_ERROR');
      }
      if (evt.text) {
        params.onChunk(evt.text);
      }
    }
  }
}

export async function simplifyReplyApi(text: string): Promise<string> {
  const res = await fetch('/api/simplify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new AppError(
      data?.error || 'Could not simplify this answer right now.',
      'SIMPLIFY_ERROR'
    );
  }
  return String(data?.simplified || text);
}

