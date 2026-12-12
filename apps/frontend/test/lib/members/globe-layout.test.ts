import { describe, expect, it } from 'vitest';
import { anglesFor, project, spreadLabels, turnSpeed, type LabelSpot } from '@/lib/members/globe-layout';

// A 100x28 label (a country name pill) unless a width is given.
const spot = (x: number, y: number, fade = 1, w = 100): LabelSpot => ({ x, y, w, h: 28, fade, dx: 0, dy: 0 });
const settle = (spots: LabelSpot[], gap: number) => {
  for (let i = 0; i < 160; i++) spreadLabels(spots, gap);
};

describe('project', () => {
  it('puts the country the globe is turned to in the centre, facing the viewer', () => {
    for (const location of [
      [20, 77],
      [38, -97],
      [-5, 120],
    ] as const) {
      const p = project(location, ...anglesFor(location));
      expect(p.x).toBeCloseTo(0.5);
      expect(p.y).toBeCloseTo(0.5);
      expect(p.depth).toBeCloseTo(1);
    }
  });

  it('puts the far side behind the globe', () => {
    expect(project([0, -103], ...anglesFor([0, 77])).depth).toBeCloseTo(-1);
  });

  it('keeps north up and east to the right', () => {
    const [phi] = anglesFor([0, 0]);
    expect(project([30, 0], phi, 0).y).toBeLessThan(0.5);
    expect(project([0, 30], phi, 0).x).toBeGreaterThan(0.5);
  });
});

describe('spreadLabels', () => {
  const GAP = 4;
  const overlaps = (a: LabelSpot, b: LabelSpot) =>
    Math.abs(a.x + a.dx - b.x - b.dx) < (a.w + b.w) / 2 + GAP - 1 &&
    Math.abs(a.y + a.dy - b.y - b.dy) < (a.h + b.h) / 2 + GAP - 1;

  it('leaves labels with room where they are', () => {
    const spots = [spot(0, 0), spot(120, 0), spot(0, 40)];
    settle(spots, GAP);
    expect(spots.map((s) => [s.dx, s.dy])).toEqual([
      [0, 0],
      [0, 0],
      [0, 0],
    ]);
  });

  it('separates a crowded cluster of wide labels, including two on the same spot', () => {
    const spots = [spot(0, 0), spot(0, 0), spot(10, 4), spot(-6, 12), spot(14, 20), spot(4, 26, 1, 60)];
    settle(spots, GAP);
    for (let i = 0; i < spots.length; i++) {
      for (let j = i + 1; j < spots.length; j++) expect(overlaps(spots[i], spots[j])).toBe(false);
    }
  });

  it('moves labels the short way: side by side ones apart vertically when that is less', () => {
    const [a, b] = [spot(0, 0), spot(30, 6)];
    settle([a, b], GAP);
    expect(Math.abs(a.dy - b.dy)).toBeGreaterThan(Math.abs(a.dx - b.dx));
  });

  it('keeps labels inside the bounds, still apart', () => {
    const spots = [spot(20, 10), spot(24, 12), spot(30, 14)];
    for (let i = 0; i < 160; i++) spreadLabels(spots, GAP, { width: 300, height: 300, lift: 20 });
    for (const s of spots) {
      expect(s.x + s.dx - s.w / 2).toBeGreaterThanOrEqual(-0.01);
      expect(s.y + s.dy - 20 - s.h / 2).toBeGreaterThanOrEqual(-0.01);
    }
    for (let i = 0; i < spots.length; i++) {
      for (let j = i + 1; j < spots.length; j++) expect(overlaps(spots[i], spots[j])).toBe(false);
    }
  });

  it('gives hidden labels no room and forgets their offset', () => {
    const hidden = { ...spot(0, 0, 0), dx: 9, dy: 9 };
    const shown = spot(0, 0);
    spreadLabels([hidden, shown], GAP);
    expect([hidden.dx, hidden.dy, shown.dx, shown.dy]).toEqual([0, 0, 0, 0]);
  });
});

describe('turnSpeed', () => {
  it('is slow with a country in front, several times faster over empty ocean', () => {
    expect(turnSpeed(1)).toBe(turnSpeed(0.85));
    expect(turnSpeed(0.4)).toBeGreaterThan(turnSpeed(1) * 5);
    expect(turnSpeed(0.7)).toBeGreaterThan(turnSpeed(0.8));
  });
});
