import { placeLabels, wrapLabel } from '@/components/map/label-placement';

const label = (id: string, x: number, y: number, priority: number, text = 'NH') => ({
  id,
  x,
  y,
  lines: [text],
  fontPx: 12,
  priority,
});

describe('placeLabels', () => {
  it('keeps the higher-priority label where two overlap', () => {
    const shown = placeLabels([label('low', 0, 0, 1), label('high', 1, 0, 5)], 1);
    expect([...shown]).toEqual(['high']);
  });

  it('shows both once zoomed in far enough to separate them', () => {
    // 10 units apart: 10 px at 1 px/unit (overlapping), 100 px at 10 px/unit (clear).
    expect(placeLabels([label('a', 0, 0, 1), label('b', 10, 0, 1)], 1).size).toBe(1);
    expect(placeLabels([label('a', 0, 0, 1), label('b', 10, 0, 1)], 10).size).toBe(2);
  });

  it('always shows a forced label, even over a higher priority', () => {
    const shown = placeLabels([{ ...label('route end', 0, 0, 0), force: true }, label('other', 1, 0, 9)], 1);
    expect(shown.has('route end')).toBe(true);
    expect(shown.has('other')).toBe(false);
  });

  it('counts every line of a wrapped label', () => {
    // Two lines are ~29 px tall: a label 20 px below the first overlaps, one 40 px below does not.
    const twoLines = { ...label('wrapped', 0, 0, 5), lines: ['Sorority Life', 'Community Center'] };
    expect(placeLabels([twoLines, label('near', 0, 20, 1)], 1).size).toBe(1);
    expect(placeLabels([twoLines, label('far', 0, 40, 1)], 1).size).toBe(2);
  });
});

describe('wrapLabel', () => {
  it('leaves a short name on one line', () => {
    expect(wrapLabel('West Hall')).toEqual(['West Hall']);
  });

  it('splits a long name at the space nearest its middle', () => {
    expect(wrapLabel('Sorority Life Community Center')).toEqual(['Sorority Life', 'Community Center']);
  });

  it('keeps a long single word whole', () => {
    expect(wrapLabel('Supercalifragilistic')).toEqual(['Supercalifragilistic']);
  });
});
