import { Airport } from '../types/flightClub';

export const AIRPORTS: Airport[] = [
  // United Kingdom
  { iata: 'LHR', name: 'London Heathrow', city: 'London', country: 'United Kingdom', region: 'UK', lat: 51.47, lon: -0.4543 },
  { iata: 'LGW', name: 'London Gatwick', city: 'London', country: 'United Kingdom', region: 'UK', lat: 51.1537, lon: -0.1821 },
  { iata: 'STN', name: 'London Stansted', city: 'London', country: 'United Kingdom', region: 'UK', lat: 51.886, lon: 0.2389 },
  { iata: 'MAN', name: 'Manchester Airport', city: 'Manchester', country: 'United Kingdom', region: 'UK', lat: 53.3537, lon: -2.275 },
  { iata: 'EDI', name: 'Edinburgh Airport', city: 'Edinburgh', country: 'United Kingdom', region: 'UK', lat: 55.9508, lon: -3.3615 },

  // European Union / EEA
  { iata: 'CDG', name: 'Paris Charles de Gaulle', city: 'Paris', country: 'France', region: 'EU', lat: 49.0097, lon: 2.5479 },
  { iata: 'ORY', name: 'Paris Orly', city: 'Paris', country: 'France', region: 'EU', lat: 48.7262, lon: 2.3652 },
  { iata: 'AMS', name: 'Amsterdam Schiphol', city: 'Amsterdam', country: 'Netherlands', region: 'EU', lat: 52.3105, lon: 4.7683 },
  { iata: 'FRA', name: 'Frankfurt Airport', city: 'Frankfurt', country: 'Germany', region: 'EU', lat: 50.0379, lon: 8.5622 },
  { iata: 'MUC', name: 'Munich Airport', city: 'Munich', country: 'Germany', region: 'EU', lat: 48.3537, lon: 11.775 },
  { iata: 'BER', name: 'Berlin Brandenburg', city: 'Berlin', country: 'Germany', region: 'EU', lat: 52.3667, lon: 13.5033 },
  { iata: 'MAD', name: 'Adolfo Suárez Madrid-Barajas', city: 'Madrid', country: 'Spain', region: 'EU', lat: 40.4983, lon: -3.5676 },
  { iata: 'BCN', name: 'Barcelona-El Prat', city: 'Barcelona', country: 'Spain', region: 'EU', lat: 41.2974, lon: 2.0833 },
  { iata: 'FCO', name: 'Rome Fiumicino', city: 'Rome', country: 'Italy', region: 'EU', lat: 41.8003, lon: 12.2389 },
  { iata: 'MXP', name: 'Milan Malpensa', city: 'Milan', country: 'Italy', region: 'EU', lat: 45.6301, lon: 8.7255 },
  { iata: 'LIS', name: 'Lisbon Humberto Delgado', city: 'Lisbon', country: 'Portugal', region: 'EU', lat: 38.7756, lon: -9.1354 },
  { iata: 'DUB', name: 'Dublin Airport', city: 'Dublin', country: 'Ireland', region: 'EU', lat: 53.4264, lon: -6.2499 },
  { iata: 'ZRH', name: 'Zurich Airport', city: 'Zurich', country: 'Switzerland', region: 'EU', lat: 47.4582, lon: 8.5555 },
  { iata: 'VIE', name: 'Vienna International', city: 'Vienna', country: 'Austria', region: 'EU', lat: 48.1103, lon: 16.5697 },
  { iata: 'CPH', name: 'Copenhagen Airport', city: 'Copenhagen', country: 'Denmark', region: 'EU', lat: 55.618, lon: 12.6508 },
  { iata: 'ARN', name: 'Stockholm Arlanda', city: 'Stockholm', country: 'Sweden', region: 'EU', lat: 59.6498, lon: 17.9238 },
  { iata: 'OSL', name: 'Oslo Gardermoen', city: 'Oslo', country: 'Norway', region: 'EU', lat: 60.1976, lon: 11.1004 },
  { iata: 'ATH', name: 'Athens International', city: 'Athens', country: 'Greece', region: 'EU', lat: 37.9364, lon: 23.9445 },

  // India (DGCA)
  { iata: 'DEL', name: 'Indira Gandhi International', city: 'New Delhi', country: 'India', region: 'IN', lat: 28.5562, lon: 77.1 },
  { iata: 'BOM', name: 'Chhatrapati Shivaji Maharaj International', city: 'Mumbai', country: 'India', region: 'IN', lat: 19.0896, lon: 72.8656 },
  { iata: 'BLR', name: 'Kempegowda International', city: 'Bengaluru', country: 'India', region: 'IN', lat: 13.1986, lon: 77.7066 },
  { iata: 'MAA', name: 'Chennai International', city: 'Chennai', country: 'India', region: 'IN', lat: 12.9941, lon: 80.1709 },
  { iata: 'HYD', name: 'Rajiv Gandhi International', city: 'Hyderabad', country: 'India', region: 'IN', lat: 17.2403, lon: 78.4294 },
  { iata: 'CCU', name: 'Netaji Subhas Chandra Bose International', city: 'Kolkata', country: 'India', region: 'IN', lat: 22.652, lon: 88.4463 },

  // United States
  { iata: 'JFK', name: 'John F. Kennedy International', city: 'New York', country: 'United States', region: 'US', lat: 40.6413, lon: -73.7781 },
  { iata: 'EWR', name: 'Newark Liberty International', city: 'Newark', country: 'United States', region: 'US', lat: 40.6895, lon: -74.1745 },
  { iata: 'LGA', name: 'LaGuardia Airport', city: 'New York', country: 'United States', region: 'US', lat: 40.7769, lon: -73.874 },
  { iata: 'BOS', name: 'Boston Logan International', city: 'Boston', country: 'United States', region: 'US', lat: 42.3656, lon: -71.0096 },
  { iata: 'ORD', name: "Chicago O'Hare International", city: 'Chicago', country: 'United States', region: 'US', lat: 41.9742, lon: -87.9073 },
  { iata: 'ATL', name: 'Hartsfield-Jackson Atlanta', city: 'Atlanta', country: 'United States', region: 'US', lat: 33.6407, lon: -84.4277 },
  { iata: 'MIA', name: 'Miami International', city: 'Miami', country: 'United States', region: 'US', lat: 25.7959, lon: -80.287 },
  { iata: 'DFW', name: 'Dallas/Fort Worth International', city: 'Dallas', country: 'United States', region: 'US', lat: 32.8998, lon: -97.0403 },
  { iata: 'DEN', name: 'Denver International', city: 'Denver', country: 'United States', region: 'US', lat: 39.8561, lon: -104.6737 },
  { iata: 'LAX', name: 'Los Angeles International', city: 'Los Angeles', country: 'United States', region: 'US', lat: 33.9416, lon: -118.4085 },
  { iata: 'SFO', name: 'San Francisco International', city: 'San Francisco', country: 'United States', region: 'US', lat: 37.6213, lon: -122.379 },
  { iata: 'SEA', name: 'Seattle-Tacoma International', city: 'Seattle', country: 'United States', region: 'US', lat: 47.4502, lon: -122.3088 },
  { iata: 'IAD', name: 'Washington Dulles International', city: 'Washington, D.C.', country: 'United States', region: 'US', lat: 38.9531, lon: -77.4565 },

  // Canada
  { iata: 'YYZ', name: 'Toronto Pearson International', city: 'Toronto', country: 'Canada', region: 'CA', lat: 43.6777, lon: -79.6248 },
  { iata: 'YVR', name: 'Vancouver International', city: 'Vancouver', country: 'Canada', region: 'CA', lat: 49.1967, lon: -123.1815 },
  { iata: 'YUL', name: 'Montréal-Trudeau International', city: 'Montreal', country: 'Canada', region: 'CA', lat: 45.4706, lon: -73.7408 },

  // Rest of World
  { iata: 'IST', name: 'Istanbul Airport', city: 'Istanbul', country: 'Turkey', region: 'OTHER', lat: 41.2753, lon: 28.7519 },
  { iata: 'DXB', name: 'Dubai International', city: 'Dubai', country: 'UAE', region: 'OTHER', lat: 25.2532, lon: 55.3657 },
  { iata: 'DOH', name: 'Hamad International', city: 'Doha', country: 'Qatar', region: 'OTHER', lat: 25.2731, lon: 51.6081 },
  { iata: 'SIN', name: 'Singapore Changi', city: 'Singapore', country: 'Singapore', region: 'OTHER', lat: 1.3644, lon: 103.9915 },
  { iata: 'HND', name: 'Tokyo Haneda', city: 'Tokyo', country: 'Japan', region: 'OTHER', lat: 35.5494, lon: 139.7798 },
  { iata: 'NRT', name: 'Tokyo Narita', city: 'Tokyo', country: 'Japan', region: 'OTHER', lat: 35.772, lon: 140.3929 },
  { iata: 'ICN', name: 'Seoul Incheon', city: 'Seoul', country: 'South Korea', region: 'OTHER', lat: 37.4602, lon: 126.4407 },
  { iata: 'HKG', name: 'Hong Kong International', city: 'Hong Kong', country: 'Hong Kong', region: 'OTHER', lat: 22.308, lon: 113.9185 },
  { iata: 'SYD', name: 'Sydney Kingsford Smith', city: 'Sydney', country: 'Australia', region: 'OTHER', lat: -33.9399, lon: 151.1753 },
  { iata: 'MEL', name: 'Melbourne Airport', city: 'Melbourne', country: 'Australia', region: 'OTHER', lat: -37.669, lon: 144.841 },
  { iata: 'MEX', name: 'Mexico City International', city: 'Mexico City', country: 'Mexico', region: 'OTHER', lat: 19.4361, lon: -99.0719 },
  { iata: 'GRU', name: 'São Paulo/Guarulhos', city: 'São Paulo', country: 'Brazil', region: 'OTHER', lat: -23.4356, lon: -46.4731 },
];

export const AIRLINES = [
  { name: 'British Airways', code: 'BA', region: 'UK' },
  { name: 'Air France', code: 'AF', region: 'EU' },
  { name: 'Lufthansa', code: 'LH', region: 'EU' },
  { name: 'KLM Royal Dutch Airlines', code: 'KL', region: 'EU' },
  { name: 'Ryanair', code: 'FR', region: 'EU' },
  { name: 'easyJet', code: 'U2', region: 'UK' },
  { name: 'Iberia', code: 'IB', region: 'EU' },
  { name: 'Air India', code: 'AI', region: 'IN' },
  { name: 'IndiGo', code: '6E', region: 'IN' },
  { name: 'Akasa Air', code: 'QP', region: 'IN' },
  { name: 'SpiceJet', code: 'SG', region: 'IN' },
  { name: 'United Airlines', code: 'UA', region: 'US' },
  { name: 'Delta Air Lines', code: 'DL', region: 'US' },
  { name: 'American Airlines', code: 'AA', region: 'US' },
  { name: 'JetBlue Airways', code: 'B6', region: 'US' },
  { name: 'Southwest Airlines', code: 'WN', region: 'US' },
  { name: 'Air Canada', code: 'AC', region: 'CA' },
  { name: 'Virgin Atlantic', code: 'VS', region: 'UK' },
  { name: 'Aer Lingus', code: 'EI', region: 'EU' },
  { name: 'SWISS', code: 'LX', region: 'EU' },
  { name: 'Emirates', code: 'EK', region: 'OTHER' },
  { name: 'Qatar Airways', code: 'QR', region: 'OTHER' },
  { name: 'Singapore Airlines', code: 'SQ', region: 'OTHER' },
  { name: 'ANA', code: 'NH', region: 'OTHER' },
];

export function findAirportByIata(iata: string): Airport | undefined {
  return AIRPORTS.find((a) => a.iata.toUpperCase() === iata.toUpperCase());
}

export function searchAirports(query: string): Airport[] {
  const q = query.trim().toLowerCase();
  if (!q) return AIRPORTS.slice(0, 12);
  return AIRPORTS.filter(
    (a) =>
      a.iata.toLowerCase().includes(q) ||
      a.city.toLowerCase().includes(q) ||
      a.name.toLowerCase().includes(q) ||
      a.country.toLowerCase().includes(q)
  ).slice(0, 12);
}

export function isEuCarrier(airlineCode: string): boolean {
  const code = airlineCode.toUpperCase();
  return ['AF', 'LH', 'KL', 'FR', 'IB', 'EI', 'LX', 'AZ', 'SK', 'AY', 'OS', 'TP'].includes(code);
}

export function isUkCarrier(airlineCode: string): boolean {
  const code = airlineCode.toUpperCase();
  return ['BA', 'U2', 'VS', 'LS', 'BY'].includes(code);
}

export function isIndianCarrier(airlineCode: string): boolean {
  const code = airlineCode.toUpperCase();
  return ['AI', '6E', 'UK', 'SG', 'QP', 'IX'].includes(code);
}
