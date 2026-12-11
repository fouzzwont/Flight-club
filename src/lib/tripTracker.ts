import { Bout } from '../types/flightClub';

export type TripTrackerStage = 'checked_in' | 'boarding' | 'in_the_air' | 'landed';

export interface TripTrackerInfo {
  stage: TripTrackerStage;
  stageIndex: 0 | 1 | 2 | 3;
  progress: number;
  isDisrupted: boolean;
  disruptionBadge?: 'Delayed' | 'Canceled' | 'Diverted';
}

function parseClockMinutes(hhmm?: string): number | null {
  if (!hhmm) return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

/**
 * Derives the 4 plain-language travel milestones for the Trip Tracker:
 * Checked in -> Boarding -> In the air -> Landed.
 */
export function getTripTrackerInfo(
  bout: Bout,
  nowDate: Date = new Date()
): TripTrackerInfo {
  const raw = bout.flightDataMeta?.rawStatus;
  const isDisrupted = bout.status !== 'on_time' || Boolean(bout.missedConnection);

  const disruptionBadge: TripTrackerInfo['disruptionBadge'] =
    bout.status === 'canceled'
      ? 'Canceled'
      : bout.status === 'diverted'
        ? 'Diverted'
        : bout.status === 'delayed'
          ? 'Delayed'
          : undefined;

  if (raw === 'arrived') {
    return {
      stage: 'landed',
      stageIndex: 3,
      progress: 0.96,
      isDisrupted,
      disruptionBadge,
    };
  }

  if (raw === 'departed' || bout.status === 'diverted') {
    return {
      stage: 'in_the_air',
      stageIndex: 2,
      progress: 0.68,
      isDisrupted,
      disruptionBadge,
    };
  }

  if (raw === 'boarding') {
    return {
      stage: 'boarding',
      stageIndex: 1,
      progress: 0.36,
      isDisrupted,
      disruptionBadge,
    };
  }

  if (raw === 'canceled' || bout.status === 'canceled') {
    return {
      stage: 'checked_in',
      stageIndex: 0,
      progress: 0.1,
      isDisrupted: true,
      disruptionBadge: 'Canceled',
    };
  }

  // Fallback for sample trips or flights without explicit live rawStatus:
  // use date + scheduled/new departure & arrival windows gently.
  const todayStr = nowDate.toISOString().slice(0, 10);
  if (bout.date && bout.date < todayStr) {
    return {
      stage: 'landed',
      stageIndex: 3,
      progress: 0.96,
      isDisrupted,
      disruptionBadge,
    };
  }

  if (bout.date === todayStr) {
    const depMins = parseClockMinutes(bout.newDeparture || bout.scheduledDeparture);
    const arrMins = parseClockMinutes(bout.newArrival || bout.scheduledArrival);
    const nowMins = nowDate.getHours() * 60 + nowDate.getMinutes();

    if (depMins !== null && arrMins !== null) {
      const normalizedArr = arrMins < depMins ? arrMins + 24 * 60 : arrMins;
      if (nowMins >= normalizedArr) {
        return {
          stage: 'landed',
          stageIndex: 3,
          progress: 0.96,
          isDisrupted,
          disruptionBadge,
        };
      }
      if (nowMins >= depMins) {
        return {
          stage: 'in_the_air',
          stageIndex: 2,
          progress: 0.68,
          isDisrupted,
          disruptionBadge,
        };
      }
      if (depMins - nowMins <= 45) {
        return {
          stage: 'boarding',
          stageIndex: 1,
          progress: 0.36,
          isDisrupted,
          disruptionBadge,
        };
      }
    }
  }

  // Default for upcoming or delayed at gate: Checked in
  if (bout.gate && bout.gate !== 'To be announced' && bout.status === 'on_time') {
    return {
      stage: 'boarding',
      stageIndex: 1,
      progress: 0.36,
      isDisrupted,
      disruptionBadge,
    };
  }

  return {
    stage: 'checked_in',
    stageIndex: 0,
    progress: 0.12,
    isDisrupted,
    disruptionBadge,
  };
}
