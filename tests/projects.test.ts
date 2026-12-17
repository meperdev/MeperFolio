import { describe, expect, it } from 'vitest';
import posEs from '../content/projects/es/01-meper-pos.md?raw';
import posEn from '../content/projects/en/01-meper-pos.md?raw';
import boardEs from '../content/projects/es/02-meper-board.md?raw';
import boardEn from '../content/projects/en/02-meper-board.md?raw';
import treesEs from '../content/projects/es/06-localtrees.md?raw';
import treesEn from '../content/projects/en/06-localtrees.md?raw';
import metricsEs from '../content/projects/es/05-vidmetrics.md?raw';
import metricsEn from '../content/projects/en/05-vidmetrics.md?raw';
import { firstSentence, initials, filterCategory } from '../src/lib/projects';

function description(raw: string): string {
  const match = /^description:\s*"(.*)"\s*$/m.exec(raw);
  if (!match) throw new Error('description missing');
  return match[1];
}

describe('project helpers', () => {
  it('returns one complete sentence, replacing a trailing colon or period cleanly', () => {
    expect(firstSentence('Alpha: beta')).toBe('Alpha.');
    expect(firstSentence('Alpha. beta')).toBe('Alpha.');
    expect(firstSentence('No boundary here')).toBe('No boundary here');
  });

  it('returns complete first sentences from the content descriptions', () => {
    expect(firstSentence(description(posEs))).toBe('POS y control de inventario multi-tenant.');
    expect(firstSentence(description(posEn))).toBe('Multi-tenant POS and inventory control.');
    expect(firstSentence(description(boardEs))).toBe(
      'Tablero kanban local-first para los issues y PRs de GitHub.',
    );
    expect(firstSentence(description(boardEn))).toBe(
      'Local-first kanban board for GitHub issues and pull requests.',
    );
    expect(firstSentence(description(treesEs))).toBe(
      'Ruteo local por hostname para worktrees de git en paralelo.',
    );
    expect(firstSentence(description(treesEn))).toBe(
      'Local hostname routing for parallel git worktrees.',
    );
    expect(firstSentence(description(metricsEs))).toBe(
      'Analiza cualquier canal de YouTube y marca qué videos rinden por encima de su propia media.',
    );
    expect(firstSentence(description(metricsEn))).toBe(
      "Paste any YouTube channel and it flags which videos beat that channel's own baseline.",
    );
  });

  it('keeps initials and category mapping deterministic', () => {
    expect(initials('A y G Negocios Internacionales')).toBe('AY');
    expect(filterCategory('app')).toBe('app');
    expect(filterCategory('web')).toBe('web');
    expect(filterCategory('mcp')).toBe('tool');
    expect(filterCategory('herdr-mod')).toBe('tool');
  });
});
