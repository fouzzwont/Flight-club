import React from 'react';
import { ArrowRight, Luggage, Plane, Ticket, Utensils } from 'lucide-react';
import { formatBookingMoney } from '../lib/bookingRanking';
import { formatPlainDate, formatPlainTime } from '../lib/dateFormat';
import {
  BookingConfirmation,
  MealPreference,
  SavedTraveler,
  SeatPreference,
} from '../types/booking';

const SEAT_LABELS: Record<SeatPreference, string> = {
  any: 'Any seat',
  window: 'Window seat',
  aisle: 'Aisle seat',
  extra_legroom: 'Extra legroom',
};

const MEAL_LABELS: Record<MealPreference, string> = {
  standard: 'Standard meal',
  vegetarian: 'Vegetarian',
  vegan: 'Vegan',
  halal: 'Halal',
  jain: 'Jain',
  gluten_free: 'Gluten-free',
};

const BARCODE_BARS = [
  3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 4, 2, 1, 3, 1, 2, 3, 1, 1, 4, 2, 1, 3, 2, 1, 2,
  1, 3, 2, 4, 1, 2,
];

function DecorativeBarcode() {
  let x = 2;
  const rects = BARCODE_BARS.map((width, idx) => {
    const el = (
      <rect
        key={idx}
        x={x}
        y={2}
        width={width}
        height={32}
        rx={0.5}
        fill="#0F172A"
        opacity={idx % 3 === 0 ? 0.92 : 0.78}
      />
    );
    x += width + (idx % 2 === 0 ? 2 : 1.5);
    return el;
  });

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${Math.ceil(x + 2)} 36`}
      className="w-full max-w-[190px] h-9 mx-auto"
      preserveAspectRatio="none"
    >
      {rects}
    </svg>
  );
}

interface TravelerPassBaseProps {
  /** Background color behind the card so edge notches reveal the page seamlessly. */
  notchBgVar?: string;
}

interface TravelerModeProps extends TravelerPassBaseProps {
  variant?: 'traveler';
  traveler: SavedTraveler;
  tripsCount: number;
  onBookAgain?: (traveler: SavedTraveler) => void;
  onEdit?: (traveler: SavedTraveler) => void;
}

interface ConfirmationModeProps extends TravelerPassBaseProps {
  variant: 'confirmation';
  confirmation: BookingConfirmation;
}

export type TravelerPassProps = TravelerModeProps | ConfirmationModeProps;

export const TravelerPass: React.FC<TravelerPassProps> = (props) => {
  const notchBg = props.notchBgVar || 'var(--fc-bg)';

  const stampText = props.variant === 'confirmation' ? 'BOOKED' : 'FREQUENT FLYER';

  return (
    <div
      className="relative rounded-3xl overflow-hidden border-2 shadow-md select-none"
      style={{
        borderColor: '#D9CDB8',
      }}
    >
      <div className="flex flex-col md:flex-row">
        {/* CREAM MAIN SECTION */}
        <div
          className="flex-1 p-5 sm:p-6 md:p-7 space-y-5 relative"
          style={{
            backgroundColor: '#FAF6EC',
            color: '#0F172A',
          }}
        >
          {/* Top bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5DCC9]">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-display font-extrabold text-sm tracking-tight text-[#0F172A]">
                <Plane className="w-4 h-4 text-[#FF6B5B]" aria-hidden="true" />
                <span>FLIGHT CLUB</span>
              </span>
              <span className="text-xs font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-[#EFE7D6] text-[#334155]">
                {props.variant === 'confirmation' ? 'Boarding Ticket' : 'Traveler Pass'}
              </span>
            </div>

            {props.variant !== 'confirmation' && props.traveler.relationLabel && (
              <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-[#EFE7D6] text-[#0F172A]">
                {props.traveler.relationLabel}
              </span>
            )}
            {props.variant === 'confirmation' && (
              <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-[#EFE7D6] text-[#0F172A]">
                {props.confirmation.bookingSummary.isTestBooking ? 'Test Ticket' : 'Confirmed'}
              </span>
            )}
          </div>

          {props.variant !== 'confirmation' ? (
            <>
              {/* Traveler Pass Identity + Route */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                <div className="sm:col-span-7 space-y-1">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                    Passenger Name
                  </div>
                  <div className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A] break-words">
                    {props.traveler.fullName || 'Flight Club Traveler'}
                  </div>
                  {props.traveler.email && (
                    <div className="text-sm text-[#475569] truncate">
                      {props.traveler.email}
                    </div>
                  )}
                </div>

                <div className="sm:col-span-5 sm:text-right space-y-1">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                    Home Airport
                  </div>
                  <div className="font-mono text-2xl font-extrabold text-[#0F172A]">
                    {(props.traveler.homeAirportIata || 'LHR').toUpperCase()}
                  </div>
                </div>
              </div>

              {/* Usual Route + Seat + Meal */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div className="p-3 rounded-2xl bg-[#F3ECDC] border border-[#E5DCC9]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Usual Route
                  </div>
                  <div className="font-mono text-lg font-extrabold text-[#0F172A] mt-0.5 flex items-center gap-1.5">
                    <span>
                      {(
                        props.traveler.usualOriginIata ||
                        props.traveler.homeAirportIata ||
                        'MAA'
                      ).toUpperCase()}
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#FF6B5B]" aria-hidden="true" />
                    <span>
                      {(props.traveler.usualDestinationIata || 'BLR').toUpperCase()}
                    </span>
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-[#F3ECDC] border border-[#E5DCC9]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Seat Preference
                  </div>
                  <div className="text-base font-bold text-[#0F172A] mt-0.5">
                    {SEAT_LABELS[props.traveler.seatPreference || 'any']}
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-[#F3ECDC] border border-[#E5DCC9]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Meal &amp; Bag
                  </div>
                  <div className="text-sm font-bold text-[#0F172A] mt-0.5 flex items-center gap-1.5">
                    <Utensils className="w-3.5 h-3.5 text-[#FF6B5B] shrink-0" aria-hidden="true" />
                    <span>
                      {MEAL_LABELS[props.traveler.mealPreference || 'standard']}
                    </span>
                  </div>
                  <div className="text-xs text-[#475569] mt-0.5 flex items-center gap-1">
                    <Luggage className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>
                      {props.traveler.bagPreference === 'one_checked_bag'
                        ? '1 checked bag'
                        : 'Carry-on only'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[#64748B]">
                <span>No ID numbers or card details are stored on this pass.</span>
                {props.onEdit && (
                  <button
                    type="button"
                    onClick={() => props.onEdit?.(props.traveler)}
                    className="min-h-[44px] px-3 py-1 rounded-lg font-bold text-[#0F172A] underline hover:opacity-75"
                  >
                    Edit pass details
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              {/* Confirmation Retro Ticket Main Section */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                <div className="sm:col-span-7 space-y-1">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                    Passenger
                  </div>
                  <div className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A]">
                    {props.confirmation.traveler.fullName}
                  </div>
                  <div className="text-sm font-semibold text-[#475569]">
                    {props.confirmation.offer.airline} ·{' '}
                    <span className="font-mono font-bold text-[#0F172A]">
                      {props.confirmation.offer.flightNumber}
                    </span>
                  </div>
                </div>

                <div className="sm:col-span-5 sm:text-right space-y-1">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                    Departure Date
                  </div>
                  <div className="text-base font-bold text-[#0F172A]">
                    {formatPlainDate(props.confirmation.offer.date)}
                  </div>
                  <div className="font-mono text-lg font-extrabold text-[#0F172A]">
                    {formatPlainTime(props.confirmation.offer.departureTime)} →{' '}
                    {formatPlainTime(props.confirmation.offer.arrivalTime)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="p-3 rounded-2xl bg-[#F3ECDC] border border-[#E5DCC9]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Route
                  </div>
                  <div className="font-mono text-xl font-extrabold text-[#0F172A] mt-0.5 flex items-center gap-1.5">
                    <span>{props.confirmation.offer.origin.iata}</span>
                    <ArrowRight className="w-4 h-4 text-[#FF6B5B]" aria-hidden="true" />
                    <span>{props.confirmation.offer.destination.iata}</span>
                  </div>
                  <div className="text-xs text-[#475569] truncate">
                    {props.confirmation.offer.origin.city} to{' '}
                    {props.confirmation.offer.destination.city}
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-[#F3ECDC] border border-[#E5DCC9]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Seat &amp; Included
                  </div>
                  <div className="text-sm font-bold text-[#0F172A] mt-0.5">
                    {SEAT_LABELS[props.confirmation.bookingSummary.seatPreference]}
                  </div>
                  <div className="text-xs text-[#475569] line-clamp-2 mt-0.5">
                    {props.confirmation.bookingSummary.includedSummary}
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-[#F3ECDC] border border-[#E5DCC9]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Total Paid
                  </div>
                  <div className="font-mono text-xl font-extrabold text-[#0F172A] mt-0.5 tabular-nums">
                    {formatBookingMoney(
                      props.confirmation.bookingSummary.totalPaid,
                      props.confirmation.bookingSummary.currency
                    )}
                  </div>
                  <div className="text-xs text-[#475569]">
                    Taxes &amp; bags included
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* PERFORATED DASHED DIVIDER WITH NOTCHES */}
        <div
          aria-hidden="true"
          className="relative flex md:flex-col items-center justify-between shrink-0"
          style={{
            backgroundColor: '#FAF6EC',
          }}
        >
          {/* Desktop Top & Bottom notches / Mobile Left & Right notches */}
          <div
            className="w-6 h-6 rounded-full -ml-3 md:ml-0 md:-mt-3 border border-[#D9CDB8] z-10 shrink-0"
            style={{ backgroundColor: notchBg }}
          />
          <div className="flex-1 w-full h-0 md:w-0 md:h-full border-t-2 md:border-t-0 md:border-l-2 border-dashed border-[#B8A88C]" />
          <div
            className="w-6 h-6 rounded-full -mr-3 md:mr-0 md:-mb-3 border border-[#D9CDB8] z-10 shrink-0"
            style={{ backgroundColor: notchBg }}
          />
        </div>

        {/* CORAL STUB */}
        <div
          className="w-full md:w-[240px] shrink-0 p-5 sm:p-6 flex flex-col justify-between gap-4 relative"
          style={{
            backgroundColor: '#FF6B5B',
            color: '#0F172A',
          }}
        >
          {/* Stamp & Top Stat */}
          <div className="flex items-start justify-between gap-2">
            {props.variant !== 'confirmation' ? (
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F172A]/80">
                  Trips Flown
                </div>
                <div className="font-mono text-3xl font-black text-[#0F172A] tabular-nums leading-none mt-1">
                  {props.tripsCount}
                </div>
              </div>
            ) : (
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F172A]/80">
                  Booking Reference
                </div>
                <div className="font-mono text-2xl font-black tracking-wider text-[#0F172A] leading-none mt-1">
                  {props.confirmation.confirmationCode}
                </div>
              </div>
            )}

            {/* Rubber Stamp */}
            <div
              className="px-2.5 py-1 border-2 border-[#0F172A] rounded-md text-[10px] font-black tracking-widest uppercase -rotate-6 bg-white/25"
              style={{ color: '#0F172A' }}
            >
              {stampText}
            </div>
          </div>

          {/* Decorative Barcode */}
          <div className="p-2.5 rounded-xl bg-[#FAF6EC] border border-[#0F172A]/20 space-y-1 text-center">
            <DecorativeBarcode />
            <div className="font-mono text-[10px] font-bold tracking-[0.2em] text-[#0F172A]">
              {props.variant === 'confirmation'
                ? `${props.confirmation.offer.origin.iata}-${props.confirmation.offer.destination.iata}-${props.confirmation.confirmationCode}`
                : `${(props.traveler.usualOriginIata || props.traveler.homeAirportIata || 'MAA').toUpperCase()}-${(props.traveler.usualDestinationIata || 'BLR').toUpperCase()}-FC`}
            </div>
          </div>

          {/* Action button */}
          {props.variant !== 'confirmation' && props.onBookAgain ? (
            <button
              type="button"
              onClick={() => props.onBookAgain?.(props.traveler)}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#0F172A] hover:opacity-90 text-[#FAF6EC] text-sm font-extrabold tracking-wide uppercase inline-flex items-center justify-center gap-2 shadow-sm"
            >
              <Ticket className="w-4 h-4" aria-hidden="true" />
              <span>BOOK AGAIN</span>
            </button>
          ) : (
            <div className="text-xs font-bold text-[#0F172A] text-center">
              Show reference {props.variant === 'confirmation' ? props.confirmation.confirmationCode : ''} at check-in
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
