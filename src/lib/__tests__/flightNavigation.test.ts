import { describe, expect, it } from 'vitest';
import { generateMockBookingOffers } from '../../../server/booking/mockBookingProvider';
import { findAirportByIata } from '../../data/airports';
import {
  buildNavigationPlanFromBout,
  buildNavigationPlanFromOffer,
  estimateLayoverTransfer,
  getTypicalTerminalForCarrier,
} from '../flightNavigation';
import { Bout } from '../../types/flightClub';

describe('Flight Navigation & Connectivity Guide', () => {
  it('assigns accurate typical terminals for major India, UK, and US hubs', () => {
    expect(getTypicalTerminalForCarrier('DEL', 'AI', true)).toBe('3');
    expect(getTypicalTerminalForCarrier('LHR', 'BA', true)).toBe('5');
    expect(getTypicalTerminalForCarrier('JFK', 'AA', true)).toBe('8');
    expect(getTypicalTerminalForCarrier('BLR', '6E', false)).toBe('1');
  });

  it('rates tight short connections vs smooth comfortable layovers accurately', () => {
    const hub = findAirportByIata('AMS')!;
    const tight = estimateLayoverTransfer({
      hub,
      airlineCode: 'KL',
      isFirstLegIntl: true,
      isSecondLegIntl: false,
      connectionMinutes: 45,
    });
    expect(tight.verdict).toBe('tight');

    const smooth = estimateLayoverTransfer({
      hub,
      airlineCode: 'KL',
      isFirstLegIntl: true,
      isSecondLegIntl: true,
      connectionMinutes: 140,
    });
    expect(smooth.verdict).toBe('smooth');
    expect(smooth.sameTerminal).toBe(true);
  });

  it('builds door-to-door checkpoints with metro transit and left luggage for booking offers', () => {
    const offers = generateMockBookingOffers({
      originIata: 'DEL',
      destinationIata: 'BOM',
      date: '2026-06-20',
      travelers: 1,
    });

    const directOffer = offers.find((o) => o.stops === 0)!;
    const oneStopOffer = offers.find((o) => o.stops === 1)!;

    const directPlan = buildNavigationPlanFromOffer(directOffer);
    expect(directPlan.checkpoints).toHaveLength(6);
    expect(directPlan.checkpoints[0].transitOptions?.length).toBeGreaterThan(0);
    expect(directPlan.checkpoints[1].leftLuggage?.length).toBeGreaterThan(0);
    expect(directPlan.layoverAssessment).toBeNull();

    const connectingPlan = buildNavigationPlanFromOffer(oneStopOffer);
    expect(connectingPlan.checkpoints).toHaveLength(7);
    expect(connectingPlan.layoverAssessment).not.toBeNull();
    expect(connectingPlan.connectivityVerdict).toBe('tight');
  });

  it('respects confirmed terminals, gates, delays, and connecting destinations on saved trips', () => {
    const del = findAirportByIata('DEL')!;
    const dxb = findAirportByIata('DXB')!;
    const sampleBout: Bout = {
      id: 'bout-nav-test',
      airline: 'Emirates',
      airlineCode: 'EK',
      flightNumber: 'EK511',
      date: '2026-07-01',
      scheduledDeparture: '04:15',
      scheduledArrival: '06:30',
      origin: del,
      destination: dxb,
      bookingReference: 'FC9988',
      cabinClass: 'Economy',
      passengers: 1,
      passengerName: 'Asha',
      passengerEmail: 'asha@example.com',
      status: 'delayed',
      delayMinutes: 55,
      reason: 'operational',
      newDeparture: '05:10',
      newArrival: '07:25',
      terminal: '3',
      gate: 'B22',
      connectingFlight: {
        flightNumber: 'EK1',
        destinationIata: 'LHR',
        scheduledDeparture: '07:45',
      },
      checklistState: {},
      gamePlan: null,
      claim: {
        status: 'Draft',
        letterSubject: '',
        letterBody: '',
        submittedDate: '',
        followUpDeadline: '2026-07-22',
        notes: '',
        history: [],
      },
      receipts: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const plan = buildNavigationPlanFromBout(sampleBout);
    expect(plan.originTerminal).toBe('3');
    expect(plan.originTerminalConfirmed).toBe(true);
    expect(plan.gate).toBe('B22');
    expect(plan.destination.iata).toBe('LHR');
    expect(plan.layoverAssessment?.hub.iata).toBe('DXB');
    expect(plan.layoverAssessment?.verdict).toBe('tight');
    expect(plan.checkpoints.some((c) => c.liveTime === '05:10')).toBe(true);
  });
});
