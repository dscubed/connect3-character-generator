type Point = { x: number; y: number };

type CubicSeg = {
  p0: Point;
  c1: Point;
  c2: Point;
  p3: Point;
};

export interface BlobOptions {
  radius: number;
  centreX?: number;
  centreY?: number;
  points?: number;         // base point count OR star point count fallback
  irregularity?: number;   // 0..1 wobble in radius
  angleNoise?: number;     // radians jitter in angle
  tension?: number;        // 0.3..1 spline tightness

  gap?: boolean;           // add a small gap along the outline
  gapSize?: number;        // 0..1 fraction of one segment to remove

  // Star options
  starPoints?: number;     // number of star tips (4, 5, 6…)
  starInset?: number;      // 0..1 how much to push inner points inwards

  // NEW: seed for deterministic output
  seed?: number | string;
}

/**
 * Generate an SVG path "d" string for a blob / star-blob with an optional gap.
 * If `seed` is provided, output is deterministic.
 */
export function generateBlobPath(opts: BlobOptions): string {
  const {
    radius,
    centreX = 0,
    centreY = 0,
    points = 6,
    irregularity = 0.25,
    angleNoise = 0.2,
    tension = 0.9,
    gap = true,
    gapSize = 0.3,
    starPoints,
    starInset = 0,
    seed,
  } = opts;

  const rand = createRng(seed);

  // ----- 1. Layout points around circle (normal or star) -----

  const hasStar = starInset > 0 && (starPoints ?? points) >= 2;
  const tipCount = starPoints ?? points;       // how many spikes if star
  const basePointCount = hasStar ? tipCount * 2 : points; // outer+inner
  if (basePointCount < 3) {
    throw new Error("points/starPoints must give at least 3 vertices");
  }

  const pts: Point[] = [];
  const step = (Math.PI * 2) / basePointCount;
  const startAngle = rand() * Math.PI * 2;

  const innerRadius = radius * (1 - Math.max(0, Math.min(starInset, 0.95)));

  for (let i = 0; i < basePointCount; i++) {
    const angle =
      startAngle +
      step * i +
      (rand() * 2 - 1) * angleNoise;

    let baseR = radius;

    if (hasStar) {
      const outer = i % 2 === 0; // even indices = spike tips
      baseR = outer ? radius : innerRadius;
    }

    const r =
      baseR *
      (rand() * 2 - 1) * irregularity +
      baseR;

    pts.push({
      x: centreX + r * Math.cos(angle),
      y: centreY + r * Math.sin(angle),
    });
  }

  // ----- 2. Convert closed Catmull-Rom spline to cubic segments -----

  const segs = catmullRomToCubicSegments(pts, tension);

  if (!gap) {
    return buildClosedPath(segs);
  }

  // ----- 3. Remove a fractional bit of ONE segment to create the gap -----

  return buildPathWithFractionalGap(segs, gapSize, rand);
}

/* ---------- RNG helpers ---------- */

// Simple Mulberry32 PRNG with a string/number seed.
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

/* ---------- geometry helpers (same as before, but seeded where needed) ---------- */

function catmullRomToCubicSegments(points: Point[], tension: number): CubicSeg[] {
  const n = points.length;
  const segs: CubicSeg[] = [];

  const getPoint = (i: number): Point => {
    const idx = (i + n) % n;
    return points[idx];
  };

  for (let i = 0; i < n; i++) {
    const p0 = getPoint(i - 1);
    const p1 = getPoint(i);
    const p2 = getPoint(i + 1);
    const p3 = getPoint(i + 2);

    const c1: Point = {
      x: p1.x + ((p2.x - p0.x) / 6) * tension,
      y: p1.y + ((p2.y - p0.y) / 6) * tension,
    };
    const c2: Point = {
      x: p2.x - ((p3.x - p1.x) / 6) * tension,
      y: p2.y - ((p3.y - p1.y) / 6) * tension,
    };

    segs.push({ p0: p1, c1, c2, p3: p2 });
  }

  return segs;
}

function buildClosedPath(segs: CubicSeg[]): string {
  if (segs.length === 0) return "";
  const first = segs[0].p0;
  const parts: string[] = [];
  parts.push(`M ${first.x.toFixed(2)} ${first.y.toFixed(2)}`);
  for (const s of segs) {
    parts.push(
      `C ${s.c1.x.toFixed(2)} ${s.c1.y.toFixed(2)} ` +
        `${s.c2.x.toFixed(2)} ${s.c2.y.toFixed(2)} ` +
        `${s.p3.x.toFixed(2)} ${s.p3.y.toFixed(2)}`
    );
  }
  parts.push("Z");
  return parts.join(" ");
}

function buildPathWithFractionalGap(
  segs: CubicSeg[],
  gapSize: number,
  rand: () => number
): string {
  const m = segs.length;
  if (m === 0) return "";

  const clampedGap = Math.max(0.02, Math.min(gapSize, 0.8));

  const gapIndex = Math.floor(rand() * m);
  const seg = segs[gapIndex];

  const mid = 0.3 + rand() * 0.4; // t in 0.3..0.7
  const half = clampedGap / 2;
  let t1 = Math.max(0, mid - half);
  let t2 = Math.min(1, mid + half);
  if (t2 - t1 < 0.02) {
    t1 = mid - 0.01;
    t2 = mid + 0.01;
  }

  const [left, rest] = splitCubic(seg, t1);
  const localT = (t2 - t1) / (1 - t1);
  const [middle, right] = splitCubic(rest, localT);
  const segBefore = t1 > 0 ? left : undefined;
  const segAfter = t2 < 1 ? right : undefined;

  const ordered: CubicSeg[] = [];
  if (segAfter) ordered.push(segAfter);
  for (let offset = 1; offset < m; offset++) {
    const idx = (gapIndex + offset) % m;
    ordered.push(segs[idx]);
  }
  if (segBefore) ordered.push(segBefore);

  const start = ordered[0].p0;
  const parts: string[] = [];
  parts.push(`M ${start.x.toFixed(2)} ${start.y.toFixed(2)}`);

  for (const s of ordered) {
    parts.push(
      `C ${s.c1.x.toFixed(2)} ${s.c1.y.toFixed(2)} ` +
        `${s.c2.x.toFixed(2)} ${s.c2.y.toFixed(2)} ` +
        `${s.p3.x.toFixed(2)} ${s.p3.y.toFixed(2)}`
    );
  }

  return parts.join(" ");
}

function splitCubic(seg: CubicSeg, t: number): [CubicSeg, CubicSeg] {
  const { p0, c1, c2, p3 } = seg;

  const lerp = (a: Point, b: Point, u: number): Point => ({
    x: a.x + (b.x - a.x) * u,
    y: a.y + (b.y - a.y) * u,
  });

  const p01 = lerp(p0, c1, t);
  const p12 = lerp(c1, c2, t);
  const p23 = lerp(c2, p3, t);

  const p012 = lerp(p01, p12, t);
  const p123 = lerp(p12, p23, t);

  const p0123 = lerp(p012, p123, t); // split point

  const left: CubicSeg = {
    p0,
    c1: p01,
    c2: p012,
    p3: p0123,
  };

  const right: CubicSeg = {
    p0: p0123,
    c1: p123,
    c2: p23,
    p3,
  };

  return [left, right];
}
