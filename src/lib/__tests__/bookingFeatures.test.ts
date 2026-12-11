import { describe, expect, it } from 'vitest';
import { BookingProviderError } from '../../../server/booking/duffelBookingProvider';
import {
  createMockBookingConfirmation,
  generateMockBookingOffers,
  getMockBookingOffer,
  getMockOrderRecord,
} from '../../../server/booking/mockBookingProvider';
import {
  computeBookingCalmScore,
  formatBookingMoney,
  rankBookingOffersBySlider,
} from '../bookingRanking';

describe('Flight Booking Feature (Stage 1 Mock & Slider)', () => {
  it('generates INR offers with full transparent pricing for India domestic routes', () => {
    const offers = generateMockBookingOffers({
      originIata: 'DEL',
      destinationIata: 'BOM',
      date: '2026-06-15',
      travelers: 2,
    });

    expect(offers).toHaveLength(5);
    for (const offer of offers) {
      expect(offer.currency).toBe('INR');
      expect(offer.totalPerPerson).toBe(
        offer.baseFarePerPerson + offer.taxesAndFeesPerPerson
      );
      expect(offer.totalForAllTravelers).toBe(offer.totalPerPerson * 2);
      expect(offer.included.bagLabel.length).toBeGreaterThan(5);
      expect(offer.included.mealsLabel.length).toBeGreaterThan(5);
      expect(offer.included.changesLabel.length).toBeGreaterThan(5);
      expect(offer.externalBookingUrl).toContain('google.com/travel/flights');
      expect(offer.externalBookingUrl).toContain('DEL');
      expect(offer.externalBookingUrl).toContain('BOM');
    }
  });

  it('generates USD offers for transatlantic routes with plain-language reasons', () => {
    const offers = generateMockBookingOffers({
      originIata: 'LHR',
      destinationIata: 'JFK',
      date: '2026-07-10',
      travelers: 1,
    });

    expect(offers.length).toBeGreaterThanOrEqual(4);
    expect(offers[0].currency).toBe('USD');
    expect(
      offers.some((o) =>
        o.plainFareLabel.toLowerCase().includes('cheapest fare, no free bag')
      )
    ).toBe(true);
    expect(
      offers.some((o) =>
        o.plainReliabilityLine.toLowerCase().includes('leaves on time most days')
      )
    ).toBe(true);
  });

  it('sorts offers strictly cheapest-first at 0 and calmest-first at 100', () => {
    const offers = generateMockBookingOffers({
      originIata: 'LHR',
      destinationIata: 'JFK',
      date: '2026-08-01',
      travelers: 1,
    });

    const cheapestRanked = rankBookingOffersBySlider(offers, 0);
    for (let i = 1; i < cheapestRanked.length; i++) {
      expect(cheapestRanked[i].totalForAllTravelers).toBeGreaterThanOrEqual(
        cheapestRanked[i - 1].totalForAllTravelers
      );
    }

    const calmestRanked = rankBookingOffersBySlider(offers, 100);
    expect(calmestRanked[0].calmScore).toBeGreaterThanOrEqual(
      calmestRanked[calmestRanked.length - 1].calmScore
    );
    expect(calmestRanked[0].stops).toBe(0);
  });

  it('calculates test booking confirmation totals accurately with and without extra checked bags', () => {
    const offers = generateMockBookingOffers({
      originIata: 'DEL',
      destinationIata: 'BLR',
      date: '2026-09-20',
      travelers: 2,
    });

    const bagExtraOffer = offers.find(
      (o) => !o.included.checkedBagIncluded && o.checkedBagFeePerPerson > 0
    )!;
    const includedBagOffer = offers.find(
      (o) => o.included.checkedBagIncluded
    )!;

    const traveler = {
      fullName: 'Asha Kulkarni',
      email: 'asha@example.com',
      phone: '+91 98765 43210',
      seatPreference: 'aisle' as const,
      bagPreference: 'one_checked_bag' as const,
    };

    const withBag = createMockBookingConfirmation({
      offerId: bagExtraOffer.id,
      offer: bagExtraOffer,
      travelers: 2,
      traveler,
      addCheckedBag: true,
    });

    expect(withBag.confirmationCode.startsWith('FC')).toBe(true);
    expect(withBag.bookingSummary.bagFeeTotal).toBe(
      bagExtraOffer.checkedBagFeePerPerson * 2
    );
    expect(withBag.bookingSummary.totalPaid).toBe(
      bagExtraOffer.totalForAllTravelers +
        bagExtraOffer.checkedBagFeePerPerson * 2
    );
    expect(withBag.bookingSummary.isTestBooking).toBe(true);

    const noExtraCharge = createMockBookingConfirmation({
      offerId: includedBagOffer.id,
      offer: includedBagOffer,
      travelers: 2,
      traveler,
      addCheckedBag: true,
    });
    expect(noExtraCharge.bookingSummary.bagFeeTotal).toBe(0);
    expect(noExtraCharge.bookingSummary.totalPaid).toBe(
      includedBagOffer.totalForAllTravelers
    );
  });

  it('formats currencies cleanly for elder readability', () => {
    expect(formatBookingMoney(5450, 'INR')).toContain('₹');
    expect(formatBookingMoney(180, 'GBP')).toContain('£');
    expect(formatBookingMoney(210, 'EUR')).toContain('€');
    expect(formatBookingMoney(620, 'USD')).toContain('$');
  });

  it('computes calm score favouring daytime nonstops over red-eyes or tight connections', () => {
    const calmDaytime = computeBookingCalmScore({
      stops: 0,
      durationMinutes: 140,
      directBaselineMinutes: 140,
      departureTime: '10:15',
      arrivalTime: '12:35',
      freeChanges: true,
    });
    const earlyRedEye = computeBookingCalmScore({
      stops: 0,
      durationMinutes: 140,
      directBaselineMinutes: 140,
      departureTime: '04:30',
      arrivalTime: '06:50',
      freeChanges: false,
    });
    const tightConnection = computeBookingCalmScore({
      stops: 1,
      connectionMinutes: 40,
      durationMinutes: 270,
      directBaselineMinutes: 140,
      departureTime: '11:00',
      arrivalTime: '15:30',
      freeChanges: false,
    });

    expect(calmDaytime).toBeGreaterThan(earlyRedEye);
    expect(earlyRedEye).toBeGreaterThan(tightConnection);
  });

  it('marks mock offers with onTimeDataAvailable = false so UI labels calm score as estimated', () => {
    const offers = generateMockBookingOffers({
      originIata: 'MAA',
      destinationIata: 'BLR',
      date: '2026-10-12',
      travelers: 1,
    });

    for (const offer of offers) {
      expect(offer.onTimeDataAvailable).toBe(false);
    }
  });

  it('handles offer freshness checks and booking recovery scenarios cleanly', () => {
    const offers = generateMockBookingOffers({
      originIata: 'LHR',
      destinationIata: 'JFK',
      date: '2026-11-05',
      travelers: 1,
    });
    const offer = offers[0];

    const available = getMockBookingOffer({
      offerId: offer.id,
      fallbackOffer: offer,
    });
    expect(available.status).toBe('available');
    expect(available.offer?.id).toBe(offer.id);

    const expiredOfferResult = getMockBookingOffer({
      offerId: offer.id,
      fallbackOffer: offer,
      simulateScenario: 'expired',
    });
    expect(expiredOfferResult.status).toBe('expired');
    expect(expiredOfferResult.offer).toBeNull();

    const priceChangedOfferResult = getMockBookingOffer({
      offerId: offer.id,
      fallbackOffer: offer,
      simulateScenario: 'price_changed',
    });
    expect(priceChangedOfferResult.status).toBe('price_changed');
    expect(priceChangedOfferResult.updatedTotal).toBeGreaterThan(
      priceChangedOfferResult.previousTotal!
    );

    const traveler = {
      fullName: 'Meera Nair',
      dateOfBirth: '1958-04-12',
      email: 'meera@example.com',
      phone: '+91 98111 22334',
      seatPreference: 'window' as const,
      bagPreference: 'carry_on_only' as const,
      mealPreference: 'vegetarian' as const,
    };

    expect(() =>
      createMockBookingConfirmation({
        offerId: offer.id,
        offer,
        travelers: 1,
        traveler,
        addCheckedBag: false,
        simulateScenario: 'expired',
      })
    ).toThrowError(BookingProviderError);

    try {
      createMockBookingConfirmation({
        offerId: offer.id,
        offer,
        travelers: 1,
        traveler,
        addCheckedBag: false,
        simulateScenario: 'price_changed',
      });
      expect.fail('Expected PRICE_CHANGED BookingProviderError');
    } catch (err) {
      expect(err).toBeInstanceOf(BookingProviderError);
      const bErr = err as BookingProviderError;
      expect(bErr.code).toBe('PRICE_CHANGED');
      expect(bErr.updatedTotal).toBeGreaterThan(bErr.previousTotal!);
      expect(bErr.updatedOffer).toBeDefined();

      // Confirm with accepted new price succeeds and writes to order store
      const confirmed = createMockBookingConfirmation(
        {
          offerId: bErr.updatedOffer!.id,
          offer: bErr.updatedOffer!,
          travelers: 1,
          traveler,
          addCheckedBag: false,
          confirmNewPrice: true,
          expectedTotalAmount: bErr.updatedTotal,
          simulateScenario: 'price_changed',
        },
        'test'
      );

      expect(confirmed.orderId).toBeTruthy();
      expect(confirmed.mode).toBe('test');
      const storedOrder = getMockOrderRecord(confirmed.orderId!);
      expect(storedOrder).not.toBeNull();
      expect(storedOrder?.confirmationCode).toBe(confirmed.confirmationCode);
      expect(storedOrder?.isTestOrder).toBe(true);
    }

    try {
      createMockBookingConfirmation({
        offerId: offer.id,
        offer,
        travelers: 1,
        traveler,
        addCheckedBag: false,
        simulateScenario: 'failed',
      });
      expect.fail('Expected BOOKING_FAILED BookingProviderError');
    } catch (err) {
      expect(err).toBeInstanceOf(BookingProviderError);
      expect((err as BookingProviderError).code).toBe('BOOKING_FAILED');
    }
  });
});
