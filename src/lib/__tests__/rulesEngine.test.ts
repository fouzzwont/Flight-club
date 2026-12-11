import { describe, expect, it } from 'vitest';
import { COMPENSATION_RULES_CONFIG } from '../../config/compensationRules';
import { findAirportByIata } from '../../data/airports';
import { Bout } from '../../types/flightClub';
import { evaluateCompensation } from '../rulesEngine';

function makeBout(overrides: Partial<Bout>): Bout {
  return {
    id: 'test-bout',
    airline: 'Air France',
    airlineCode: 'AF',
    flightNumber: 'AF1204',
    date: '2026-11-30',
    scheduledDeparture: '10:00',
    scheduledArrival: '12:00',
    origin: findAirportByIata('CDG')!,
    destination: findAirportByIata('FCO')!,
    bookingReference: 'ABC123',
    cabinClass: 'Economy',
    passengers: 1,
    passengerName: 'Test Passenger',
    passengerEmail: 'test@example.com',
    status: 'delayed',
    delayMinutes: 200,
    reason: 'operational',
    checklistState: {},
    gamePlan: null,
    claim: {
      status: 'Draft',
      letterSubject: '',
      letterBody: '',
      submittedDate: '',
      followUpDeadline: '',
      notes: '',
      history: [],
    },
    receipts: [],
    createdAt: '2026-11-30T00:00:00Z',
    updatedAt: '2026-11-30T00:00:00Z',
    ...overrides,
  };
}

describe('evaluateCompensation rules engine', () => {
  it('returns EU261 short-haul EUR 250 for CDG -> FCO 3h+ operational delay', () => {
    const res = evaluateCompensation(makeBout({}));
    expect(res.eligible).toBe('yes');
    expect(res.amount).toBe(250);
    expect(res.currency).toBe('EUR');
    expect(res.regulation).toContain('EU261');
    expect(res.confidence).toBe('High');
    expect(res.disclaimer).toBe(COMPENSATION_RULES_CONFIG.disclaimer);
  });

  it('multiplies EU261 compensation by passenger count', () => {
    const res = evaluateCompensation(makeBout({ passengers: 3 }));
    expect(res.amount).toBe(750);
    expect(res.amountPerPassenger).toBe(250);
  });

  it('denies EU261 cash payout when delay is under 180 minutes', () => {
    const res = evaluateCompensation(makeBout({ delayMinutes: 140 }));
    expect(res.eligible).toBe('no');
    expect(res.amount).toBe(0);
  });

  it('waives EU261 cash payout for extraordinary weather circumstances while preserving duty of care', () => {
    const res = evaluateCompensation(
      makeBout({ reason: 'weather', delayMinutes: 240 })
    );
    expect(res.eligible).toBe('no');
    expect(res.amount).toBe(0);
    expect(res.dutyOfCare.length).toBeGreaterThan(0);
  });

  it('evaluates UK261 long-haul GBP 520 for LHR -> JFK cancellation', () => {
    const res = evaluateCompensation(
      makeBout({
        airline: 'British Airways',
        airlineCode: 'BA',
        flightNumber: 'BA177',
        origin: findAirportByIata('LHR')!,
        destination: findAirportByIata('JFK')!,
        status: 'canceled',
        delayMinutes: 0,
        reason: 'technical',
      })
    );
    expect(res.eligible).toBe('yes');
    expect(res.amount).toBe(520);
    expect(res.currency).toBe('GBP');
    expect(res.regulation).toContain('UK261');
  });

  it('does not apply EU261 to JFK -> CDG on a non-EU US carrier', () => {
    const res = evaluateCompensation(
      makeBout({
        airline: 'Delta Air Lines',
        airlineCode: 'DL',
        flightNumber: 'DL264',
        origin: findAirportByIata('JFK')!,
        destination: findAirportByIata('CDG')!,
        status: 'delayed',
        delayMinutes: 240,
        reason: 'technical',
      })
    );
    expect(res.regulation).toContain('US DOT');
    expect(res.amount).toBe(0);
  });

  it('applies EU261 to JFK -> CDG on an EU carrier', () => {
    const res = evaluateCompensation(
      makeBout({
        airline: 'Air France',
        airlineCode: 'AF',
        flightNumber: 'AF007',
        origin: findAirportByIata('JFK')!,
        destination: findAirportByIata('CDG')!,
        status: 'delayed',
        delayMinutes: 300,
        reason: 'technical',
      })
    );
    expect(res.regulation).toContain('EU261');
    expect(res.eligible).toBe('yes');
    expect(res.amount).toBe(600);
  });

  it('evaluates India DGCA cancellation compensation for DEL -> BOM', () => {
    const res = evaluateCompensation(
      makeBout({
        airline: 'IndiGo',
        airlineCode: '6E',
        flightNumber: '6E2142',
        origin: findAirportByIata('DEL')!,
        destination: findAirportByIata('BOM')!,
        status: 'canceled',
        delayMinutes: 0,
        reason: 'operational',
      })
    );
    expect(res.regulation).toContain('DGCA');
    expect(res.eligible).toBe('yes');
    expect(res.currency).toBe('INR');
    expect(res.amount).toBe(7500);
    expect(res.dutyOfCare.length).toBeGreaterThan(0);
  });

  it('returns US DOT refund guidance with zero fixed cash payout for ORD -> SFO cancellation', () => {
    const res = evaluateCompensation(
      makeBout({
        airline: 'United Airlines',
        airlineCode: 'UA',
        flightNumber: 'UA442',
        origin: findAirportByIata('ORD')!,
        destination: findAirportByIata('SFO')!,
        status: 'canceled',
        delayMinutes: 0,
        reason: 'crew',
      })
    );
    expect(res.regulation).toContain('US DOT');
    expect(res.eligible).toBe('maybe');
    expect(res.amount).toBe(0);
    expect(res.currency).toBe('USD');
  });

  it('uses arrivalDelayMinutes over departureDelayMinutes for EU261 threshold', () => {
    const res = evaluateCompensation(
      makeBout({
        delayMinutes: 140,
        departureDelayMinutes: 140,
        arrivalDelayMinutes: 195,
      })
    );
    expect(res.delayBasis).toBe('arrival');
    expect(res.delayMinutesUsed).toBe(195);
    expect(res.eligible).toBe('yes');
    expect(res.amount).toBe(250);
  });
});
