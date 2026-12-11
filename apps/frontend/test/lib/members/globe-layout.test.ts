import { describe, expect, it } from 'vitest';
import { anglesFor, project, spreadPhotos, turnSpeed, type PhotoSpot } from '@/lib/members/globe-layout';

const spot = (x: number, y: number, fade = 1): PhotoSpot => ({ x, y, fade, dx: 0, dy: 0 });
const settle = (spots: PhotoSpot[], size: number) => {
  for (let i = 0; i < 120; i++) spreadPhotos(spots, size);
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

describe('spreadPhotos', () => {
  it('leaves photos with room where they are', () => {
    const spots = [spot(0, 0), spot(100, 0)];
    settle(spots, 36);
    expect(spots.map((s) => [s.dx, s.dy])).toEqual([
      [0, 0],
      [0, 0],
    ]);
  });

  it('separates a crowded cluster, including two on the same spot', () => {
    const spots = [spot(0, 0), spot(0, 0), spot(10, 4), spot(-6, 12), spot(14, 20), spot(4, 26)];
    settle(spots, 36);
    for (let i = 0; i < spots.length; i++) {
      for (let j = i + 1; j < spots.length; j++) {
        const [a, b] = [spots[i], spots[j]];
        expect(Math.hypot(a.x + a.dx - b.x - b.dx, a.y + a.dy - b.y - b.dy)).toBeGreaterThan(34);
      }
    }
  });

  it('gives hidden photos no room and forgets their offset', () => {
    const hidden = { ...spot(0, 0, 0), dx: 9, dy: 9 };
    const shown = spot(0, 0);
    spreadPhotos([hidden, shown], 36);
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
