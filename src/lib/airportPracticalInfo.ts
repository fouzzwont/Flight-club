import { Airport } from '../types/flightClub';

export interface LeftLuggageSpot {
  id: string;
  name: string;
  location: string;
  hours: string;
  typicalCost: string;
}

export interface AirportTransportOption {
  id: string;
  mode: string;
  route: string;
  duration: string;
  typicalFare: string;
  stepFreeNote: string;
}

export interface AirportPracticalGuide {
  airportIata: string;
  leftLuggage: LeftLuggageSpot[];
  transportOptions: AirportTransportOption[];
  paymentsTip: string;
  localTips: string[];
}

export function getAirportPracticalGuide(airport: Airport): AirportPracticalGuide {
  const iata = airport.iata.toUpperCase();

  if (iata === 'LHR') {
    return {
      airportIata: iata,
      leftLuggage: [
        {
          id: 'lhr-lug-1',
          name: 'Excess Baggage Company (Terminals 2, 3, 4, 5)',
          location: 'Arrivals halls in every Heathrow terminal',
          hours: '05:30 – 23:00 daily',
          typicalCost: 'Around £7.50 per bag for up to 3 hours',
        },
        {
          id: 'lhr-lug-2',
          name: 'Paddington Station Left Luggage',
          location: 'Platform 12 side concourse, London Paddington',
          hours: '07:00 – 23:00 daily',
          typicalCost: 'Around £7.50 – £15 per bag',
        },
      ],
      transportOptions: [
        {
          id: 'lhr-tr-1',
          mode: 'Elizabeth Line Train',
          route: 'Heathrow T2/3/4/5 to Paddington & Central London',
          duration: '28 – 35 minutes',
          typicalFare: '£12.80 each way (tap card or Oyster)',
          stepFreeNote: 'Step-free lifts from terminal to platform and street.',
        },
        {
          id: 'lhr-tr-2',
          mode: 'Piccadilly Line Underground',
          route: 'Heathrow to Central London',
          duration: '45 – 55 minutes',
          typicalFare: '£5.60 each way',
          stepFreeNote: 'Step-free at Heathrow terminals; check central stations.',
        },
        {
          id: 'lhr-tr-3',
          mode: 'Local Taxi / Bus to Windsor',
          route: 'Terminal 5 to Windsor town center',
          duration: '15 – 20 minutes',
          typicalFare: '£22 – £30 taxi, or £3 bus',
          stepFreeNote: 'Door-to-door drop-off with easy seating.',
        },
      ],
      paymentsTip:
        'Contactless bank cards, Apple Pay, and Google Pay work almost everywhere, including on trains and buses. Carry £10–£15 in small notes just in case.',
      localTips: [
        'Tap the same bank card in and out at train ticket barriers so you are never overcharged.',
        'Allow extra time walking back through Terminal 5 security during late afternoon.',
        'Ask cafe staff for tap water — it is free and safe to drink across London.',
      ],
    };
  }

  if (iata === 'DEL') {
    return {
      airportIata: iata,
      leftLuggage: [
        {
          id: 'del-lug-1',
          name: 'Terminal 3 Cloakroom / Left Luggage',
          location: 'Near Arrival Forecourt & Metro linkway, Terminal 3',
          hours: 'Open 24 hours',
          typicalCost: 'Around ₹300 – ₹500 per bag depending on hours',
        },
        {
          id: 'del-lug-2',
          name: 'New Delhi Metro Station Lockers',
          location: 'Airport Express Line concourse',
          hours: '05:00 – 23:30 daily',
          typicalCost: 'Around ₹100 – ₹200 per bag',
        },
      ],
      transportOptions: [
        {
          id: 'del-tr-1',
          mode: 'Airport Express Metro (Orange Line)',
          route: 'Terminal 3 to Aerocity or New Delhi Station',
          duration: '5 min to Aerocity · 20 min to center',
          typicalFare: '₹20 – ₹60 each way',
          stepFreeNote: 'Lifts and escalators available at every station.',
        },
        {
          id: 'del-tr-2',
          mode: 'Prepaid Airport Taxi / App Cab',
          route: 'Terminal 3 Arrivals pickup zone',
          duration: '10 – 40 minutes depending on traffic',
          typicalFare: '₹250 – ₹650',
          stepFreeNote: 'Door-to-door air-conditioned ride.',
        },
      ],
      paymentsTip:
        'Cards and UPI (PhonePe, Google Pay, Paytm) are widely accepted at Aerocity, metro counters, and restaurants. Keep ₹300–₹500 in ₹50/₹100 notes for small stalls and tips.',
      localTips: [
        'Keep your passport and boarding pass handy to re-enter the airport terminal building.',
        'Drink only sealed bottled water and ask restaurants for mild spice if preferred.',
        'Evening traffic into central Delhi grows heavy after 17:00 — use the Metro for reliable return timing.',
      ],
    };
  }

  if (iata === 'CDG') {
    return {
      airportIata: iata,
      leftLuggage: [
        {
          id: 'cdg-lug-1',
          name: 'Bagages du Monde (Terminal 2)',
          location: 'Terminal 2 TGV/RER station level 4, opposite Sheraton',
          hours: '06:00 – 21:30 daily',
          typicalCost: 'Around €12 – €18 per bag',
        },
        {
          id: 'cdg-lug-2',
          name: 'Gare du Nord Left Luggage',
          location: 'Level -1 next to taxi exit, Paris Gare du Nord',
          hours: '06:15 – 23:15 daily',
          typicalCost: 'Around €5.50 – €9.50 per locker',
        },
      ],
      transportOptions: [
        {
          id: 'cdg-tr-1',
          mode: 'RER B Suburban Train',
          route: 'CDG Terminal 2 or 1 to Gare du Nord / Châtelet',
          duration: '30 – 38 minutes',
          typicalFare: '€11.80 each way',
          stepFreeNote: 'Lifts at CDG T2; ask staff before boarding at older Paris stops.',
        },
        {
          id: 'cdg-tr-2',
          mode: 'Official Flat-Rate Paris Taxi',
          route: 'Official Arrivals taxi rank',
          duration: '35 – 55 minutes',
          typicalFare: '€56 Right Bank / €65 Left Bank',
          stepFreeNote: 'Only use the official marked taxi queue.',
        },
      ],
      paymentsTip:
        'Visa and Mastercard tap-to-pay work in nearly every bakery, market, and train machine. Carry €15–€20 in coins or small notes for small bakery items and public restrooms.',
      localTips: [
        'Keep your RER train ticket until you exit the station gates.',
        'Greet shopkeepers with a simple "Bonjour" before asking a question — it always helps.',
        'Leave extra buffer at CDG Terminal 1 or 2E passport control on return.',
      ],
    };
  }

  if (iata === 'ORD') {
    return {
      airportIata: iata,
      leftLuggage: [
        {
          id: 'ord-lug-1',
          name: 'Partner Luggage Storage (Rosemont / Union Station)',
          location: 'Union Station Baggage Check & nearby Rosemont hotels',
          hours: '07:00 – 22:00 daily',
          typicalCost: 'Around $8 – $12 per bag',
        },
      ],
      transportOptions: [
        {
          id: 'ord-tr-1',
          mode: 'CTA Blue Line Train',
          route: 'O’Hare Lower Level to Rosemont, Avondale, or Downtown Loop',
          duration: '6 min to Rosemont · 40 min to Loop',
          typicalFare: '$5 leaving O’Hare, $2.50 returning',
          stepFreeNote: 'Elevator access from terminals and Loop stations.',
        },
        {
          id: 'ord-tr-2',
          mode: 'Taxi or Rideshare',
          route: 'Arrivals pickup curb',
          duration: '15 – 45 minutes',
          typicalFare: '$25 – $55 each way',
          stepFreeNote: 'Direct curb-to-curb drop-off.',
        },
      ],
      paymentsTip:
        'Credit cards, debit cards, and tap-to-pay work directly at CTA train turnstiles and almost all restaurants. Keep $10–$20 in small bills for tips.',
      localTips: [
        'The CTA Blue Line runs 24 hours and avoids highway traffic.',
        'Check which terminal your return gate is in — Terminals 1, 2, 3, and 5 are connected by the ATS airport train.',
      ],
    };
  }

  if (iata === 'JFK' || iata === 'SFO') {
    const isJfk = iata === 'JFK';
    return {
      airportIata: iata,
      leftLuggage: [
        {
          id: `${iata.toLowerCase()}-lug-1`,
          name: isJfk
            ? 'SmartCarte Luggage Storage (Terminals 1, 4, 8)'
            : 'Airport Travel Agency Luggage Storage (International Terminal)',
          location: isJfk
            ? 'Arrivals level near baggage claim'
            : 'International Terminal Main Hall near G gates',
          hours: '06:00 – 22:00 daily',
          typicalCost: 'Around $15 – $25 per bag',
        },
      ],
      transportOptions: [
        {
          id: `${iata.toLowerCase()}-tr-1`,
          mode: isJfk ? 'AirTrain + Subway / LIRR' : 'BART Rapid Train',
          route: isJfk
            ? 'JFK to Jamaica Station, then Manhattan or Brooklyn'
            : 'SFO International Terminal to Millbrae or Downtown SF',
          duration: isJfk ? '35 – 55 minutes' : '25 – 35 minutes',
          typicalFare: isJfk ? '$11.40 – $15.50 each way' : '$5 – $11 each way',
          stepFreeNote: 'Step-free elevators at AirTrain and BART stations.',
        },
        {
          id: `${iata.toLowerCase()}-tr-2`,
          mode: 'Official Airport Taxi / App Ride',
          route: 'Marked Arrivals taxi stand',
          duration: '20 – 50 minutes',
          typicalFare: isJfk ? '$45 – $70' : '$35 – $60',
          stepFreeNote: 'Direct curb drop-off.',
        },
      ],
      paymentsTip:
        'Contactless bank cards and mobile wallets work on trains and at nearly all cafes. Keep $10–$20 in small bills for tips and small counter purchases.',
      localTips: [
        'Save your terminal number before leaving so you head straight to the right security line on return.',
        'Weekday afternoon traffic starts around 15:30 — rail is much more predictable than road.',
      ],
    };
  }

  return {
    airportIata: iata,
    leftLuggage: [
      {
        id: `${iata.toLowerCase()}-lug-1`,
        name: `${airport.iata} Arrivals Left-Luggage / Cloakroom`,
        location: `Main Arrivals concourse or nearby train station in ${airport.city}`,
        hours: 'Typically 06:00 – 22:00 (check terminal desk)',
        typicalCost: 'Usually $8 – $15 per bag',
      },
    ],
    transportOptions: [
      {
        id: `${iata.toLowerCase()}-tr-1`,
        mode: 'Airport Rail or Express Bus',
        route: `${airport.iata} Terminal to ${airport.city} center`,
        duration: '15 – 35 minutes',
        typicalFare: 'Typically $4 – $14 each way',
        stepFreeNote: 'Ask station staff for lift/elevator access.',
      },
      {
        id: `${iata.toLowerCase()}-tr-2`,
        mode: 'Licensed Airport Taxi',
        route: 'Official Arrivals taxi stand outside baggage claim',
        duration: '15 – 30 minutes',
        typicalFare: 'Typically $20 – $40 each way',
        stepFreeNote: 'Door-to-door ride with minimal walking.',
      },
    ],
    paymentsTip:
      'Cards and mobile payments (or UPI in India) are accepted at most restaurants and train ticket machines. Carry a little local cash in small notes for local buses or small cafes.',
    localTips: [
      `Keep your passport, boarding pass, and ${airport.iata} terminal number with you while outside.`,
      'Take a photo of the station or bus stop where you got off so returning is easy.',
      'Aim to be back inside the airport terminal before your countdown ends.',
    ],
  };
}
