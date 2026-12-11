import { Airport } from '../types/flightClub';

/**
 * Format an ISO date string (YYYY-MM-DD or full ISO timestamp) into plain English,
 * for example: "Monday, 30 November".
 */
export function formatPlainDate(dateInput: string, includeYear = false): string {
  if (!dateInput) return '';
  const trimmed = dateInput.trim();
  const dateObj = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? new Date(`${trimmed}T12:00:00`)
    : new Date(trimmed);

  if (Number.isNaN(dateObj.getTime())) return dateInput;

  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(dateObj);
  const day = dateObj.getDate();
  const month = new Intl.DateTimeFormat('en-US', { month: 'long' }).format(dateObj);
  if (includeYear) {
    return `${weekday}, ${day} ${month} ${dateObj.getFullYear()}`;
  }
  return `${weekday}, ${day} ${month}`;
}

/**
 * Format HH:MM (24-hour) into plain 12-hour clock time, e.g. "16:30" -> "4:30 PM".
 */
export function formatPlainTime(hhmm: string): string {
  if (!hhmm) return '';
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return hhmm;
  const hour24 = Math.min(23, Math.max(0, Number(match[1])));
  const minute = Math.min(59, Math.max(0, Number(match[2])));
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, '0')} ${suffix}`;
}

/**
 * Format date and time together, for example: "Monday, 30 November, 4:30 PM".
 */
export function formatPlainDateTime(dateInput: string, hhmm: string): string {
  const d = formatPlainDate(dateInput);
  const t = formatPlainTime(hhmm);
  if (d && t) return `${d}, ${t}`;
  return d || t;
}

/**
 * Format time with the airport's local time note so travelers know which clock applies.
 */
export function formatAirportLocalTime(
  hhmm: string,
  airport?: Pick<Airport, 'city' | 'iata'> | null
): string {
  const timeStr = formatPlainTime(hhmm);
  if (!timeStr) return '';
  if (!airport) return `${timeStr} (airport local time)`;
  return `${timeStr} (${airport.city} airport local time)`;
}

/**
 * Format minutes as clear spoken words, e.g. 200 -> "3 hours 20 minutes".
 */
export function formatPlainDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  const hPart = hrs === 0 ? '' : hrs === 1 ? '1 hour' : `${hrs} hours`;
  const mPart = mins === 0 ? '' : mins === 1 ? '1 minute' : `${mins} minutes`;
  if (hPart && mPart) return `${hPart} ${mPart}`;
  return hPart || mPart || '0 minutes';
}

/**
 * Format an ISO timestamp into plain date and time, e.g. "Monday, 30 November, 4:30 PM".
 */
export function formatPlainTimestamp(isoTimestamp: string): string {
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) return isoTimestamp;
  const hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(
    d.getMinutes()
  ).padStart(2, '0')}`;
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return formatPlainDateTime(`${yyyy}-${mm}-${dd}`, hhmm);
}

/**
 * Format an ISO timestamp into plain relative wording, e.g. "Just now", "4 minutes ago".
 */
export function formatRelativeTimeAgo(isoTimestamp: string): string {
  const ts = Date.parse(isoTimestamp);
  if (Number.isNaN(ts)) return 'recently';
  const diffSec = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (diffSec < 45) return 'just now';
  const diffMin = Math.round(diffSec / 60);
  if (diffMin === 1) return '1 minute ago';
  if (diffMin < 60) return `${diffMin} minutes ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr === 1) return '1 hour ago';
  if (diffHr < 24) return `${diffHr} hours ago`;
  return formatPlainTimestamp(isoTimestamp);
}
