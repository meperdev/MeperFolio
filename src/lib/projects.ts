export type ProjectCategory = 'app' | 'web' | 'mcp' | 'herdr-mod';
export type FilterCategory = 'app' | 'web' | 'plugin' | 'tool';

export function firstSentence(text: string): string {
  const trimmed = text.trim();
  const match = /[.:]\s/.exec(trimmed);
  if (!match) return trimmed;
  return `${trimmed.slice(0, match.index).trim()}.`;
}

const META_BUDGET = 28;

export function projectMetaRow(categoryLabel: string, stack: string[]): string {
  if (stack.length === 0) return categoryLabel;
  const withCount = (base: string, count: number) => (count > 0 ? `${base} +${count}` : base);
  const two = withCount(
    stack.length > 1
      ? `${categoryLabel} · ${stack[0]} · ${stack[1]}`
      : `${categoryLabel} · ${stack[0]}`,
    stack.length - (stack.length > 1 ? 2 : 1),
  );
  if (two.length <= META_BUDGET) return two;
  return withCount(`${categoryLabel} · ${stack[0]}`, stack.length - 1);
}

export function initials(value: string): string {
  return value
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join('')
    .toUpperCase();
}

export function filterCategory(category: ProjectCategory): FilterCategory {
  if (category === 'app') return 'app';
  if (category === 'web') return 'web';
  return 'tool';
}
