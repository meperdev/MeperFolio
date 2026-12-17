import { describe, expect, it } from 'vitest';
import themesCss from '../src/styles/themes.css?raw';
import overridesCss from '../src/styles/contrast-overrides.css?raw';

interface Palette {
  name: string;
  tokens: Record<string, string>;
}

function parseTokens(body: string): Record<string, string> {
  const tokens: Record<string, string> = {};
  for (const match of body.matchAll(/--t-([a-z0-9-]+):\s*([^;]+);/g)) {
    tokens[match[1]] = match[2].trim();
  }
  return tokens;
}

/** Parses the generated palette blocks plus the :root fallback. */
function paletteEntries(css: string): Palette[] {
  const out: Palette[] = [];
  for (const match of css.matchAll(/:root\s*\{([\s\S]*?)\}/g)) {
    out.push({ name: ':root', tokens: parseTokens(match[1]) });
  }
  for (const match of css.matchAll(/html\[data-theme="([^"]+)"\]\s*\{([\s\S]*?)\}/g)) {
    out.push({ name: match[1], tokens: parseTokens(match[2]) });
  }
  return out;
}

const baseEntries = paletteEntries(themesCss);
const overrideBlocks = Array.from(overridesCss.matchAll(/html\[data-theme="([^"]+)"\]\s*\{([\s\S]*?)\}/g), (match) => ({
  name: match[1],
  tokens: parseTokens(match[2]),
}));

// Merge the override sheet over the generated palette tokens.
const entries = baseEntries.map((entry) => ({ name: entry.name, tokens: { ...entry.tokens } }));
for (const override of overrideBlocks) {
  const target = entries.find((entry) => entry.name === override.name);
  if (target) Object.assign(target.tokens, override.tokens);
}

function rgb(hex: string): [number, number, number] {
  let value = hex.trim();
  if (value.length === 4) {
    value = `#${[...value.slice(1)].map((char) => char + char).join('')}`;
  }
  if (!/^#[0-9a-fA-F]{6}$/.test(value)) {
    throw new Error(`Unsupported colour token: ${hex}`);
  }
  const int = Number.parseInt(value.slice(1), 16);
  return [(int >> 16) & 255, (int >> 8) & 255, int & 255];
}

function luminance(color: [number, number, number]): number {
  const channel = (value: number) => {
    const v = value / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = color.map(channel);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(fg: string, bg: string): number {
  const a = luminance(rgb(fg));
  const b = luminance(rgb(bg));
  const light = Math.max(a, b);
  const dark = Math.min(a, b);
  return (light + 0.05) / (dark + 0.05);
}

describe('UI contrast floor across all palettes', () => {
  it('covers the root fallback and all 22 generated palettes', () => {
    expect(entries.length).toBe(23);
    expect(entries.map((entry) => entry.name)).toContain('tokyo-night');
    expect(entries.map((entry) => entry.name)).toContain('white');
  });

  it('only overrides palettes that exist in themes.css', () => {
    expect(overrideBlocks.length).toBeGreaterThan(0);
    const known = new Set(baseEntries.map((entry) => entry.name));
    expect(overrideBlocks.filter((block) => !known.has(block.name)).map((block) => block.name)).toEqual(
      [],
    );
    expect(overrideBlocks.every((block) => Object.keys(block.tokens).length > 0)).toBe(true);
  });

  it('keeps ink, muted and subtle text at WCAG AA on every surface', () => {
    const failures: string[] = [];
    for (const { name, tokens } of entries) {
      const backgrounds = [
        ['canvas', tokens.bg],
        ['surface-1', tokens.surface],
        ['surface-2', tokens['surface-2']],
      ] as const;
      const roles = [
        ['ink', tokens.text],
        ['ink-muted', tokens['text-secondary']],
        ['ink-subtle', tokens['text-muted']],
      ] as const;
      for (const [roleName, value] of roles) {
        for (const [backgroundName, background] of backgrounds) {
          const ratio = contrast(value, background);
          if (ratio < 4.5) {
            failures.push(`${name} ${roleName} on ${backgroundName}: ${ratio.toFixed(2)}`);
          }
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('keeps on-primary ink at WCAG AA over every primary fill', () => {
    const failures: string[] = [];
    for (const { name, tokens } of entries) {
      const ratio = contrast(tokens['brand-ink'], tokens.brand);
      if (ratio < 4.5) {
        failures.push(`${name} on-primary on primary: ${ratio.toFixed(2)}`);
      }
    }
    expect(failures).toEqual([]);
  });
});
