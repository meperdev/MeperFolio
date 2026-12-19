import { describe, expect, it } from 'vitest';
import { formatMonth } from '../src/lib/dates';

describe('month formatting helper', () => {
  it('formats YYYY-MM in Spanish and English via Intl', () => {
    expect(formatMonth('2026-05', 'es')).toBe('may 2026');
    expect(formatMonth('2026-05', 'en')).toBe('May 2026');
    expect(formatMonth('2026-08', 'es')).toBe('ago 2026');
    expect(formatMonth('2026-12', 'en')).toBe('Dec 2026');
  });

  it('passes non-matching strings through unchanged', () => {
    expect(formatMonth('Actualmente', 'es')).toBe('Actualmente');
    expect(formatMonth('Present', 'en')).toBe('Present');
    expect(formatMonth('unknown', 'es')).toBe('unknown');
    expect(formatMonth('2026-13', 'en')).toBe('2026-13');
    expect(formatMonth('2026', 'en')).toBe('2026');
  });
});
