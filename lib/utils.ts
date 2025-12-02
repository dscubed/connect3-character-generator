import { Point } from "./blob";

/**
 * Simple Mulberry32 PRNG with a string/number seed.
 * @param seed The seed value to initialize the PRNG. Can be a number or string.
 * @returns A function that generates a pseudo-random number between 0 and 1.
 */
export function createRng(seed?: number | string): () => number {
  if (seed === undefined) {
    return () => Math.random();
  }

  let s = hashSeed(seed);

  return function mulberry32(): number {
    s |= 0;
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Hash a seed value to a 32-bit integer.
 * @param seed The seed value to hash. Can be a number or string.
 * @returns A 32-bit integer hash of the seed.
 */
function hashSeed(seed: number | string): number {
  if (typeof seed === "number") {
    return seed | 0;
  }
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h | 0;
}

/**
 * Check if a point is inside a polygon using the even-odd rule.
 * @param p The point to test
 * @param poly The polygon defined as an array of points
 * @returns True if inside, else false
 */
export function isPointInPolygon(p: Point, poly: Point[]): boolean {
  // Even-odd rule; works for any simple polygon (convex or concave)
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;

    const intersect =
      yi > p.y !== yj > p.y &&
      p.x <
        ((xj - xi) * (p.y - yi)) / ((yj - yi) || 1e-9) + xi;

    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Calculate the shortest distance from a point to a line segment.
 * @param p The point
 * @param a The start point of the segment
 * @param b The end point of the segment
 * @returns The shortest distance from point p to the segment ab
 */
export function pointToSegmentDistance(p: Point, a: Point, b: Point): number {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const wx = p.x - a.x;
  const wy = p.y - a.y;

  const len2 = vx * vx + vy * vy || 1e-9;
  let t = (wx * vx + wy * vy) / len2;
  t = Math.max(0, Math.min(1, t));

  const projX = a.x + vx * t;
  const projY = a.y + vy * t;

  return Math.hypot(p.x - projX, p.y - projY);
}

/**
 * Calculate the minimum distance from a point to the edges of a polygon.
 * @param p The point
 * @param poly The polygon defined as an array of points
 * @returns The minimum distance from point p to the edges of the polygon
 */
export function minDistanceToPolygonEdges(p: Point, poly: Point[]): number {
  let min = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const d = pointToSegmentDistance(p, poly[j], poly[i]);
    if (d < min) min = d;
  }
  return min;
}