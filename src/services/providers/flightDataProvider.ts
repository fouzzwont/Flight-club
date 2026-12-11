import {
  AlternateFlight,
  Bout,
  DisruptionReason,
  FlightDataMeta,
  FlightStatus,
  HotelOption,
} from '../../types/flightClub';

export interface FlightStatusUpdate {
  status: FlightStatus;
  delayMinutes: number;
  arrivalDelayMinutes?: number;
  departureDelayMinutes?: number;
  reason: DisruptionReason;
  newDeparture?: string;
  newArrival?: string;
  missedConnection?: boolean;
  terminal?: string;
  gate?: string;
  flightDataMeta?: FlightDataMeta;
}

export interface FlightDataProvider {
  providerName: string;
  getFlightStatus(bout: Bout): Promise<FlightStatusUpdate>;
  getAlternateFlights(bout: Bout): Promise<AlternateFlight[]>;
  getNearbyHotels(bout: Bout): Promise<HotelOption[]>;
}
