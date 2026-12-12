// Geometry for the home page's members globe (components/home/MembersGlobe.tsx): where each country
// lands on screen, and how the country labels share the space without covering each other.

export type LatLng = readonly [number, number];

/** Sphere radius as a share of half the canvas (cobe's constant). */
const RADIUS = 0.8;

/** Rotation [phi, theta] that brings [lat, lng] to the front of the globe. */
export function anglesFor([lat, lng]: LatLng): [number, number] {
  return [Math.PI - ((lng * Math.PI) / 180 - Math.PI / 2), (lat * Math.PI) / 180];
}

export interface Projected {
  /** Position as a share of the square canvas, 0–1 from its top left. */
  x: number;
  y: number;
  /** 1 facing the viewer, 0 on the rim, negative behind the globe. */
  depth: number;
}

/** Where a point on the surface appears for a rotation (the projection cobe draws its markers with). */
export function project([lat, lng]: LatLng, phi: number, theta: number): Projected {
  const a = (lat * Math.PI) / 180;
  const l = (lng * Math.PI) / 180;
  const px = Math.cos(a) * Math.cos(l);
  const py = Math.sin(a);
  const pz = -Math.cos(a) * Math.sin(l);
  const x = Math.cos(phi) * px + Math.sin(phi) * pz;
  const z = Math.cos(phi) * pz - Math.sin(phi) * px;
  const up = Math.cos(theta) * py - Math.sin(theta) * z;
  return {
    x: (RADIUS * x + 1) / 2,
    y: (1 - RADIUS * up) / 2,
    depth: Math.sin(theta) * py + Math.cos(theta) * z,
  };
}

/** A country's label: its anchor (the dot), its size, how visible it is, and how far it has been moved. */
export interface LabelSpot {
  x: number;
  y: number;
  /** Label width and height in px (0 until measured: it then takes no room). */
  w: number;
  h: number;
  /** 0 hidden – 1 fully shown. A fading label takes up proportionally less room. */
  fade: number;
  dx: number;
  dy: number;
}

const PULL = 0.12;
const PASSES = 12;

/**
 * Nudges the labels of neighbouring countries apart, in place: each drifts back towards its own dot
 * while every overlapping pair is pushed apart, the short way (sideways or up and down), until
 * `gap` px separates them. With `bounds`, labels are also kept inside that box (each label's centre
 * sits `lift` px above its anchor). Called once a frame, starting from the last frame's offsets, so
 * labels glide rather than jump as the globe turns.
 */
export function spreadLabels(
  spots: LabelSpot[],
  gap: number,
  bounds?: { width: number; height: number; lift: number }
): void {
  const shown = spots.filter((s) => s.fade > 0);
  for (const s of spots) {
    if (s.fade > 0) {
      s.dx *= 1 - PULL;
      s.dy *= 1 - PULL;
    } else {
      s.dx = 0;
      s.dy = 0;
    }
  }
  for (let pass = 0; pass < PASSES; pass++) {
    for (let i = 0; i < shown.length; i++) {
      for (let j = i + 1; j < shown.length; j++) {
        const a = shown[i];
        const b = shown[j];
        const fade = (a.fade + b.fade) / 2;
        const gapX = b.x + b.dx - (a.x + a.dx);
        const gapY = b.y + b.dy - (a.y + a.dy);
        const overlapX = ((a.w + b.w) / 2 + gap) * fade - Math.abs(gapX);
        const overlapY = ((a.h + b.h) / 2 + gap) * fade - Math.abs(gapY);
        if (overlapX <= 0 || overlapY <= 0) continue;
        // Two labels on the very same spot part sideways.
        if (overlapX < overlapY || (gapX === 0 && gapY === 0)) {
          const push = (overlapX / 2) * (gapX < 0 ? -1 : 1);
          a.dx -= push;
          b.dx += push;
        } else {
          const push = (overlapY / 2) * (gapY < 0 ? -1 : 1);
          a.dy -= push;
          b.dy += push;
        }
      }
    }
    if (bounds) for (const s of shown) keepInside(s, bounds);
  }
}

function keepInside(s: LabelSpot, { width, height, lift }: { width: number; height: number; lift: number }) {
  const x = Math.min(Math.max(s.x + s.dx, s.w / 2), width - s.w / 2);
  const y = Math.min(Math.max(s.y + s.dy - lift, s.h / 2), height - s.h / 2);
  s.dx = x - s.x;
  s.dy = y + lift - s.y;
}

/** Turn per frame while members face the viewer, and how many times faster over empty ocean. */
const TURN = 0.0025;
const EMPTY_SPEEDUP = 7;

/**
 * How fast the globe should turn, from how squarely the best-placed country faces the viewer (the
 * largest `depth`): unhurried with members in view, quick where there are none (the Pacific).
 */
export function turnSpeed(bestDepth: number): number {
  const t = Math.min(1, Math.max(0, (0.85 - bestDepth) / 0.3));
  return TURN * (1 + (EMPTY_SPEEDUP - 1) * t * t * (3 - 2 * t));
}
