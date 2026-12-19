import { describe, expect, it } from 'vitest';
import {
  extractGithubUsername,
  parseContributionsHtml,
} from '../src/lib/github-contributions';

const SAMPLE_HTML = `
<div class="js-yearly-contributions">
  <h2>3,173 contributions in the last year</h2>
  <table>
    <tbody>
      <tr>
        <td data-date="2026-12-12" id="contribution-day-component-0-1" data-level="2"></td>
        <tool-tip for="contribution-day-component-0-1">9 contributions on December 12th.</tool-tip>
        <td data-date="2026-12-10" id="contribution-day-component-0-0" data-level="0"></td>
        <tool-tip for="contribution-day-component-0-0">No contributions on December 10th.</tool-tip>
        <td data-date="2026-12-11" id="contribution-day-component-1-0" data-level="1"></td>
        <tool-tip for="contribution-day-component-1-0">1 contribution on December 11th.</tool-tip>
        <td data-date="2026-12-13" id="contribution-day-component-2-0" data-level="3"></td>
        <tool-tip for="contribution-day-component-2-0">14 contributions on December 13th.</tool-tip>
        <td data-date="2026-12-14" id="contribution-day-component-3-0" data-level="4"></td>
        <tool-tip for="contribution-day-component-3-0">32 contributions on December 14th.</tool-tip>
        <td data-date="2026-12-15" id="contribution-day-component-4-0" data-level="1"></td>
        <tool-tip for="contribution-day-component-4-0">2 contributions on December 15th.</tool-tip>
        <td data-date="2026-12-16" id="contribution-day-component-5-0" data-level="0"></td>
        <tool-tip for="contribution-day-component-5-0">No contributions on December 16th.</tool-tip>
        <td data-date="2026-12-17" id="contribution-day-component-6-0" data-level="2"></td>
        <tool-tip for="contribution-day-component-6-0">7 contributions on December 17th.</tool-tip>
      </tr>
    </tbody>
  </table>
</div>
`;

describe('github-contributions parser', () => {
  it('extracts usernames from canonical GitHub profile URLs', () => {
    expect(extractGithubUsername('https://github.com/meperdev')).toBe('meperdev');
    expect(extractGithubUsername('https://github.com/meperdev/')).toBe('meperdev');
    expect(extractGithubUsername('https://github.com/meperdev/MeperFolio')).toBeNull();
    expect(extractGithubUsername('https://gitlab.com/meperdev')).toBeNull();
  });

  it('parses annual total, sorted daily levels, tooltip counts, and weekly columns', () => {
    const parsed = parseContributionsHtml(SAMPLE_HTML, 'meperdev');
    expect(parsed).not.toBeNull();
    expect(parsed!.username).toBe('meperdev');
    expect(parsed!.profileUrl).toBe('https://github.com/meperdev');
    expect(parsed!.total).toBe(3173);
    expect(parsed!.days).toHaveLength(8);
    expect(parsed!.days[0]).toEqual({ date: '2026-12-10', level: 0, count: 0 });
    expect(parsed!.days[1]).toEqual({ date: '2026-12-11', level: 1, count: 1 });
    expect(parsed!.days[2]).toEqual({ date: '2026-12-12', level: 2, count: 9 });
    expect(parsed!.days[3]).toEqual({ date: '2026-12-13', level: 3, count: 14 });
    expect(parsed!.days[4]).toEqual({ date: '2026-12-14', level: 4, count: 32 });
    expect(parsed!.weeks).toHaveLength(2);
    expect(parsed!.weeks[0]).toHaveLength(7);
    expect(parsed!.weeks[1]).toHaveLength(1);
  });

  it('falls back to summing tooltip counts when the headline total is absent', () => {
    const withoutHeading = SAMPLE_HTML.replace('3,173 contributions in the last year', '');
    const parsed = parseContributionsHtml(withoutHeading, 'meperdev');
    expect(parsed?.total).toBe(65);
  });

  it('returns null on empty or unrecognized markup', () => {
    expect(parseContributionsHtml('', 'meperdev')).toBeNull();
    expect(parseContributionsHtml('<html><body>rate limited</body></html>', 'meperdev')).toBeNull();
    expect(parseContributionsHtml(SAMPLE_HTML, '')).toBeNull();
  });
});
