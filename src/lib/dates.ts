import type { Locale } from './i18n';

const YEAR_MONTH = /^(\d{4})-(\d{2})$/;

/** Formats `YYYY-MM` as a short month + year in the page locale; other strings pass through. */
export function formatMonth(value: string, locale: Locale): string {
  const match = YEAR_MONTH.exec(value);
  if (!match) return value;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return value;
  const date = new Date(Date.UTC(year, month - 1, 1));
  const formatted = new Intl.DateTimeFormat(locale, {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
  return formatted.replace(/\s+de\s+/g, ' ');
}
