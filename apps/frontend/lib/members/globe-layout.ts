// Geometry for the home page's members globe (components/home/MembersGlobe.tsx): where each country
// lands on screen, and how the members' photos share the space without covering each other.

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

/** A country's photo: its dot, how visible it is, and how far it has been moved from its place. */
export interface PhotoSpot {
  x: number;
  y: number;
  /** 0 hidden – 1 fully shown. A fading photo takes up proportionally less room. */
  fade: number;
  dx: number;
  dy: number;
}

const PULL = 0.12;
const PASSES = 12;

/**
 * Nudges photos of neighbouring countries apart, in place: each drifts back towards its own dot
 * while every overlapping pair is pushed to `size` apart. Called once a frame, starting from the
 * last frame's offsets, so photos glide rather than jump as the globe turns.
 */
export function spreadPhotos(spots: PhotoSpot[], size: number): void {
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
        const gapX = b.x + b.dx - (a.x + a.dx);
        const gapY = b.y + b.dy - (a.y + a.dy);
        const distance = Math.hypot(gapX, gapY);
        const push = ((size * (a.fade + b.fade)) / 2 - distance) / 2;
        if (push <= 0) continue;
        // Two photos on the very same spot part sideways.
        const ux = distance > 0.01 ? gapX / distance : 1;
        const uy = distance > 0.01 ? gapY / distance : 0;
        a.dx -= ux * push;
        a.dy -= uy * push;
        b.dx += ux * push;
        b.dy += uy * push;
      }
    }
  }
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
