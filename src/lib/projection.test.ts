import { describe, expect, it } from 'vitest';
import { PRESETS } from './presets';
import { projectYear } from './projection';

const preset = (key: string) => PRESETS.find(p => p.key === key)!;

describe('year projection', () => {
  it('turns minutes into hours', () => {
    expect(projectYear(preset('walk'))).toEqual({ value: '122', label: 'hours' }); // 20 min × 365
  });
  it('counts amounts and weekly habits', () => {
    expect(projectYear(preset('water'))).toEqual({ value: '2,920', label: 'glasses' });
    expect(projectYear(preset('workout'))).toEqual({ value: '156', label: 'times' });
    expect(projectYear(preset('steps'))).toEqual({ value: '2.9 million', label: 'steps' });
  });
  it('shows pages as books and quit habits as days free', () => {
    expect(projectYear(preset('read'))).toEqual({ value: '3,650', label: 'pages, about 12 books' });
    expect(projectYear(preset('smoking'))).toEqual({ value: '365', label: 'days free' });
  });
});
