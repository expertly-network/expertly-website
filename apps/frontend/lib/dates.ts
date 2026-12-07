// Every user-facing date in the app goes through here, so they all read the same way:
// "Dec 6, 2026" — three-letter month (first letter capitalised), day, comma, year. The month is
// cut to three letters by hand: en-GB's own short month is "Sept" for September.
// `utc: true` is for date-only values stored as midnight UTC (testimonial dates, join dates), so
// they don't shift a day in time zones behind UTC.

type DateInput = string | number | Date;

interface Options {
  utc?: boolean;
  /** An IANA zone (e.g. an event's own `timezone`); wins over `utc`. */
  timeZone?: string | null;
}

function toDate(value: DateInput): Date {
  return value instanceof Date ? value : new Date(value);
}

function formatter(parts: Intl.DateTimeFormatOptions, { utc, timeZone }: Options = {}): Intl.DateTimeFormat {
  const zone = timeZone || (utc ? 'UTC' : undefined);
  return new Intl.DateTimeFormat('en-GB', { ...parts, ...(zone ? { timeZone: zone } : {}) });
}

// The day, three-letter month and year of a date, in the given zone.
function dateParts(value: DateInput, options?: Options): { day: string; month: string; year: string } {
  const parts = formatter({ day: 'numeric', month: 'long', year: 'numeric' }, options).formatToParts(toDate(value));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '';
  return { day: part('day'), month: part('month').slice(0, 3), year: part('year') };
}

/** "6" */
export function formatDayOfMonth(value: DateInput, options?: Options): string {
  return dateParts(value, options).day;
}

/** "Dec 6, 2026" */
export function formatDate(value: DateInput, options?: Options): string {
  const { day, month, year } = dateParts(value, options);
  return `${month} ${day}, ${year}`;
}

/** "Dec 6" */
export function formatDayMonth(value: DateInput, options?: Options): string {
  const { day, month } = dateParts(value, options);
  return `${month} ${day}`;
}

/** "Dec 2026" */
export function formatMonthYear(value: DateInput, options?: Options): string {
  const { month, year } = dateParts(value, options);
  return `${month} ${year}`;
}

/** "Dec" */
export function formatMonth(value: DateInput, options?: Options): string {
  return dateParts(value, options).month;
}

/** "3:45 pm" */
export function formatTime(value: DateInput, options?: Options): string {
  return formatter({ hour: 'numeric', minute: '2-digit', hour12: true }, options).format(toDate(value));
}

/** "Oct 27, 2026, 3:45 pm" */
export function formatDateTime(value: DateInput, options?: Options): string {
  return `${formatDate(value, options)}, ${formatTime(value, options)}`;
}

/**
 * An event's date span: "Oct 27", "Oct 27–29", "Oct 30 – Nov 2" (no year — the events list groups
 * rows under a month-and-year heading).
 */
export function formatDayRange(start: DateInput, end: DateInput | null, options?: Options): string {
  if (!end) return formatDayMonth(start, options);
  if (formatDate(start, options) === formatDate(end, options)) return formatDayMonth(start, options);
  if (formatMonthYear(start, options) === formatMonthYear(end, options)) {
    return `${formatDayMonth(start, options)}–${formatDayOfMonth(end, options)}`;
  }
  return `${formatDayMonth(start, options)} – ${formatDayMonth(end, options)}`;
}

const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 60 * 60],
  ['month', 30 * 24 * 60 * 60],
  ['week', 7 * 24 * 60 * 60],
  ['day', 24 * 60 * 60],
  ['hour', 60 * 60],
  ['minute', 60],
];

/** "5 minutes ago", "1 hour ago", "2 days ago", "3 months ago" — "just now" under a minute. */
export function formatTimeAgo(value: DateInput, now: DateInput = new Date()): string {
  const seconds = Math.max(0, (toDate(now).getTime() - toDate(value).getTime()) / 1000);
  const rtf = new Intl.RelativeTimeFormat('en-GB', { numeric: 'always' });
  for (const [unit, size] of RELATIVE_UNITS) {
    if (seconds >= size) return rtf.format(-Math.floor(seconds / size), unit);
  }
  return 'just now';
}
