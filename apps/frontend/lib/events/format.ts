// Shared event display formatting — used by the homepage's Upcoming Events section and,
// once built, the standalone Events page.

import { formatDayOfMonth, formatMonth, formatMonthYear } from '@/lib/dates';

export function formatEventMonth(iso: string): string {
  return formatMonth(iso);
}

/** "Dec": a three-letter month (en-GB's short form says "Sept", so it's sliced). */
function shortMonth(iso: string, timeZone?: string): string {
  return formatMonth(iso, { timeZone }).slice(0, 3);
}

/**
 * The events list's compact date span: "4 Dec", "1–4 Dec", "30 Oct – 2 Nov". The full form
 * (formatDayRange) still goes in the cell's tooltip / accessible label.
 */
export function formatEventDateShort(start: string, end: string | null, timeZone?: string): string {
  const day = (iso: string) => formatDayOfMonth(iso, { timeZone });
  const single = `${day(start)} ${shortMonth(start, timeZone)}`;
  if (!end || day(start) + formatMonthYear(start, { timeZone }) === day(end) + formatMonthYear(end, { timeZone })) {
    return single;
  }
  if (formatMonthYear(start, { timeZone }) === formatMonthYear(end, { timeZone })) {
    return `${day(start)}–${day(end)} ${shortMonth(start, timeZone)}`;
  }
  return `${single} – ${day(end)} ${shortMonth(end, timeZone)}`;
}

export function formatEventDay(iso: string): string {
  return formatDayOfMonth(iso);
}

// The event type labels the public filter offers. events.event_type is free text; these are the
// values the event imports use, matched exactly by GET /v1/events?type=.
export const EVENT_TYPES = [
  'Seminar',
  'Webinar',
  'Conference',
  'Training',
  'Workshop',
  'Forum',
  'Certificate Course',
  'Roundtable',
  'Summit',
] as const;

// The events page's two tabs. Mirrors EVENT_KINDS / COURSE_EVENT_TYPES in
// packages/shared-types/event.ts (the API decides membership; this only shapes the Type filter) —
// kept here because shared-types is `import type`-only on the frontend.
export type EventKind = 'events' | 'courses';
export const EVENT_KIND_TABS: readonly { key: EventKind; label: string }[] = [
  { key: 'events', label: 'Events' },
  { key: 'courses', label: 'Courses & certificates' },
];
export const COURSE_EVENT_TYPES: readonly string[] = ['Certificate Course', 'Training'];

/** The Type filter's options on one tab. */
export function eventTypesForKind(kind: EventKind | undefined): readonly string[] {
  if (kind === 'courses') return EVENT_TYPES.filter((t) => COURSE_EVENT_TYPES.includes(t));
  if (kind === 'events') return EVENT_TYPES.filter((t) => !COURSE_EVENT_TYPES.includes(t));
  return EVENT_TYPES;
}

const FORMAT_LABEL: Record<string, string> = {
  in_person: 'In Person',
  virtual: 'Online',
  hybrid: 'Hybrid',
};

// An online event has no physical location — show "Online" wherever a location would go, never
// the city/country an admin may have filled in.
export function isOnlineEvent(event: { eventFormat: string | null }): boolean {
  return event.eventFormat === 'virtual';
}

// Imported events use placeholder text ("NA", "N/A", "-") where a city or venue isn't known.
const PLACEHOLDER_PLACE = /^(n\/?a|na|-+|—|tba|tbc|none|null|not stated)$/i;

/** A city or venue name, or null when it's empty or an import placeholder like "NA". */
export function cleanPlace(value: string | null | undefined): string | null {
  const v = value?.trim();
  return v && !PLACEHOLDER_PLACE.test(v) ? v : null;
}

export function formatEventFormat(format: string | null): string | null {
  return format ? (FORMAT_LABEL[format] ?? format) : null;
}

// Short words kept lower-case inside a title-cased heading (never as the first word).
const MINOR_WORDS = new Set([
  'a',
  'an',
  'and',
  'as',
  'at',
  'by',
  'for',
  'in',
  'of',
  'on',
  'or',
  'the',
  'to',
  'under',
  'with',
  'vs',
]);

// Imported event titles arrive in mixed shapes ("SEMINAR ON FILING OF MCA FORMS", "IBC , 2016").
// Display-time clean-up: tidy whitespace before punctuation, and title-case a title written
// entirely in capitals. Short all-caps tokens (MCA, GST, IBC) stay as acronyms.
export function normalizeEventTitle(title: string): string {
  let t = title
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?)])/g, '$1')
    .replace(/\(\s+/g, '(')
    .replace(/,(?=[^\s\d])/g, ', ')
    .trim();

  const letters = t.replace(/[^A-Za-z]/g, '');
  const upper = letters.replace(/[^A-Z]/g, '');
  if (letters.length >= 8 && upper.length / letters.length > 0.85) {
    let first = true;
    t = t.replace(/[A-Za-z0-9][A-Za-z0-9'’]*/g, (word) => {
      const lower = word.toLowerCase();
      // Ordinals and numbers ("57TH", "2025") just lose their capitals.
      if (/^\d/.test(word)) {
        first = false;
        return lower;
      }
      const isFirst = first;
      first = false;
      if (!isFirst && MINOR_WORDS.has(lower)) return lower;
      // 2–4 letter all-caps words that aren't ordinary words are treated as acronyms.
      if (word.length <= 4 && word === word.toUpperCase() && !MINOR_WORDS.has(lower) && !COMMON_SHORT.has(lower)) {
        return word;
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    });
  }
  return t;
}

// Ordinary short words that should be title-cased rather than kept as acronyms.
const COMMON_SHORT = new Set([
  'act',
  'new',
  'law',
  'tax',
  'day',
  'key',
  'how',
  'why',
  'what',
  'from',
  'into',
  'your',
  'our',
  'all',
  'are',
  'is',
  'it',
  'its',
  'be',
  'up',
  'out',
  'top',
  'two',
  'one',
  'more',
  'year',
  'meet',
  'live',
  'role',
  'risk',
  'deal',
  'audit',
  'rule',
  'rules',
  'era',
  'big',
  'next',
  'best',
  'case',
  'cost',
  'data',
  'form',
  'forms',
  'fund',
  'debt',
  'loan',
  'land',
  'over',
  'part',
  'plan',
  'sale',
  'tips',
  'need',
  'news',
  'firm',
  'firms',
  'work',
  'with',
  'this',
  'that',
  'will',
  'can',
  'do',
  'not',
  'no',
  'we',
  'you',
  'us',
]);
