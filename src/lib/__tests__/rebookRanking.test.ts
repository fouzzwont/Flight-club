import { describe, expect, it } from 'vitest';
import { AlternateFlight } from '../../types/flightClub';
import { rankRebookOptions } from '../rebookRanking';

const SAMPLE_OPTIONS: AlternateFlight[] = [
  {
    id: 'opt-one-stop',
    airline: 'Carrier A',
    airlineCode: 'CA',
    flightNumber: 'CA101',
    departureTime: '14:00',
    arrivalTime: '20:00',
    durationMinutes: 360,
    stops: 1,
    stopAirports: ['AMS'],
    isSameAirline: true,
    tag: 'Same airline',
    checkPriceUrl: 'https://www.google.com/travel/flights',
    rationale: 'One stop on your original airline.',
  },
  {
    id: 'opt-earliest',
    airline: 'Carrier B',
    airlineCode: 'CB',
    flightNumber: 'CB202',
    departureTime: '14:30',
    arrivalTime: '17:00',
    durationMinutes: 150,
    stops: 0,
    stopAirports: [],
    isSameAirline: false,
    tag: 'Earliest',
    checkPriceUrl: 'https://www.google.com/travel/flights',
    rationale: 'Nonstop, earliest arrival.',
  },
  {
    id: 'opt-nonstop-later',
    airline: 'Carrier C',
    airlineCode: 'CC',
    flightNumber: 'CC303',
    departureTime: '15:15',
    arrivalTime: '18:15',
    durationMinutes: 180,
    stops: 0,
    stopAirports: [],
    isSameAirline: false,
    isPartner: true,
    tag: 'Fewest stops',
    checkPriceUrl: 'https://www.google.com/travel/flights',
    rationale: 'Nonstop partner flight.',
  },
];

describe('rankRebookOptions', () => {
  it('sorts by earliest arrival when mode is earliest', () => {
    const ranked = rankRebookOptions(SAMPLE_OPTIONS, 'earliest');
    expect(ranked.map((o) => o.id)).toEqual([
      'opt-earliest',
      'opt-nonstop-later',
      'opt-one-stop',
    ]);
  });

  it('sorts by fewest stops then arrival time when mode is fewest_stops', () => {
    const ranked = rankRebookOptions(SAMPLE_OPTIONS, 'fewest_stops');
    expect(ranked.map((o) => o.id)).toEqual([
      'opt-earliest',
      'opt-nonstop-later',
      'opt-one-stop',
    ]);
  });

  it('puts same airline and partners first when mode is same_airline', () => {
    const ranked = rankRebookOptions(SAMPLE_OPTIONS, 'same_airline');
    expect(ranked.map((o) => o.id)).toEqual([
      'opt-one-stop',
      'opt-nonstop-later',
      'opt-earliest',
    ]);
  });

  it('does not mutate the input array', () => {
    const copy = [...SAMPLE_OPTIONS];
    rankRebookOptions(SAMPLE_OPTIONS, 'earliest');
    expect(SAMPLE_OPTIONS).toEqual(copy);
  });
});
