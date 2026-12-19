import { describe, expect, expectTypeOf, it } from 'vitest';
import type { Locale } from '../src/lib/i18n';
import { UI } from '../src/i18n/ui';

describe('UI dictionary', () => {
  it('keeps the exact same key set in both locales', () => {
    expect(Object.keys(UI.es).sort()).toEqual(Object.keys(UI.en).sort());
    expect(Object.keys(UI.es).length).toBeGreaterThan(0);
  });

  it('types both locales to exactly the same keys', () => {
    expectTypeOf<keyof typeof UI.es>().toEqualTypeOf<keyof typeof UI.en>();
  });

  it('gives every key a non-empty translated string in every locale', () => {
    for (const locale of ['es', 'en'] as Locale[]) {
      for (const [key, value] of Object.entries(UI[locale])) {
        expect(typeof value, `${locale}.${key} must be a string`).toBe('string');
        expect(value.trim(), `${locale}.${key} must not be empty`).not.toBe('');
      }
    }
  });

  it('translates the language switch label per locale', () => {
    expect(UI.es.languageSwitch).not.toBe(UI.en.languageSwitch);
  });
});
