import { createRng } from './utils';

export type Point = { 
  x: number; 
  y: number
};

// Cubic Bezier segment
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
  seed?: number | string;

  // Base point count OR star point count fallback
  points?: number;

  // Radius wobble amount, 0 to 1
  irregularity?: number;

  // Angle noise (jitter) per point, in radians
  angleNoise?: number;

  // Spline tightness, 0.3 to 1
  tension?: number;

  // Add a small gap along the outline
  gap?: boolean;

  // Fraction of one segment to remove, 0 to 1
  gapSize?: number;

  // Number of star tips, recommended min of 4 
  starPoints?: number;

  // How much to push inner points inwards, 0 to 1
  starInset?: number;
}

export interface BlobBackgroundOptions {
  // Factor to scale the shape outwards from centre, 0 to 1
  expansion?: number;

  // Extra randomness per point, 0 to 1
  wobble?: number;
}

/**
 * Spline and path helpers
 */

/**
 * Convert an array of points to cubic segments using Catmull-Rom spline
 * @param points Array of points to convert
 * @param tension The tension parameter (0.3 to 1)
 * @returns Cubic segments representing the Catmull-Rom spline
 */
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

/**
 * Split a cubic Bezier segment at parameter t into two segments
 * @param seg Cubic segment to split
 * @param t Parameter along the segment (0 to 1)
 * @returns The two resulting cubic segments
 */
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

  const p0123 = lerp(p012, p123, t);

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

/**
 * Build closed path from cubic segments
 * @param segs Cubic segments
 * @returns SVG path data string
 */
function buildClosedPath(segs: CubicSeg[]): string {
  if (segs.length === 0) return '';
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
  parts.push('Z');
  return parts.join(' ');
}

/**
 * Build path with a fractional gap limited to the top-right region 
 * @param segs Cubic segments
 * @param gapSize The fractional gap size (0 to 1)
 * @param rand The random number generator function
 * @returns SVG path data string
 */
function buildPathWithFractionalGap(
  segs: CubicSeg[],
  gapSize: number,
  rand: () => number
): string {
  const m = segs.length;
  if (m === 0) return '';

  const clampedGap = Math.max(0.02, Math.min(gapSize, 0.8));

  /**
   * Choose gapIndex near top-right of bounding box
   */

  // Midpoint of a cubic at t = 0.5
  const cubicMidpoint = (s: CubicSeg) => {
    const t = 0.5;
    const u = 1 - t;

    const x =
      u * u * u * s.p0.x +
      3 * u * u * t * s.c1.x +
      3 * u * t * t * s.c2.x +
      t * t * t * s.p3.x;

    const y =
      u * u * u * s.p0.y +
      3 * u * u * t * s.c1.y +
      3 * u * t * t * s.c2.y +
      t * t * t * s.p3.y;

    return { x, y };
  };

  const mids: { x: number; y: number }[] = [];
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;

  for (let i = 0; i < m; i++) {
    const mid = cubicMidpoint(segs[i]);
    mids.push(mid);
    if (mid.x < minX) minX = mid.x;
    if (mid.x > maxX) maxX = mid.x;
    if (mid.y < minY) minY = mid.y;
    if (mid.y > maxY) maxY = mid.y;
  }

  const width = maxX - minX || 1;
  const height = maxY - minY || 1;

  // Score: 1 at top-right, 0 at bottom-left
  const scores: number[] = [];
  let maxScore = -Infinity;

  for (let i = 0; i < m; i++) {
    const mid = mids[i];
    const nx = (mid.x - minX) / width; // 0 left -> 1 right
    const ny = (mid.y - minY) / height; // 0 top -> 1 bottom

    const score = nx + (1 - ny); // right + top
    scores[i] = score;
    if (score > maxScore) maxScore = score;
  }

  // Allow a small band near the best, so it is not always the exact same segment
  const tolerance = 0.15; // smaller = tighter cluster at top-right
  const candidates: number[] = [];
  for (let i = 0; i < m; i++) {
    if (scores[i] >= maxScore - tolerance) {
      candidates.push(i);
    }
  }

  const gapIndex =
    candidates.length > 0
      ? candidates[Math.floor(rand() * candidates.length)]
      : Math.floor(rand() * m); // Very defensive fallback

  const seg = segs[gapIndex];

  const mid = 0.3 + rand() * 0.4;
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

  if (segAfter) {
    ordered.push(segAfter);
  }

  for (let offset = 1; offset < m; offset++) {
    const idx = (gapIndex + offset) % m;
    ordered.push(segs[idx]);
  }

  if (segBefore) {
    ordered.push(segBefore);
  }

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

  return parts.join(' ');
}

/**
 * Generate foreground path (the character outline)
 * @param options Blob options
 * @returns The SVG path data string
 */
export function generateBlobPath(options: BlobOptions): string {
  const { gap = true, gapSize = 0.3 } = options;
  const geom = generateBlobGeometry(options);

  if (!gap) {
    return buildClosedPath(geom.segments);
  }

  return buildPathWithFractionalGap(
    geom.segments,
    gapSize,
    geom.rand
  );
}

/**
 * Blob generation
 */

export interface BlobGeometry {
  centreX: number;
  centreY: number;
  tension: number;
  points: Point[];
  segments: CubicSeg[];

  // Seeded random number generator, advanced to end of point generation
  rand: () => number;
}

/**
 * Generate blob geometry (the outline)
 * @param options Blob options 
 * @returns The blob geometry
 */
export function generateBlobGeometry(options: BlobOptions): BlobGeometry {
  const {
    radius,
    centreX = 0,
    centreY = 0,
    points = 6,
    irregularity = 0.25,
    angleNoise = 0.2,
    tension = 0.9,
    starPoints,
    starInset = 0,
    seed,
  } = options;

  const rand = createRng(seed);

  const hasStar = starInset > 0 && (starPoints ?? points) >= 2;
  const tipCount = starPoints ?? points;
  const basePointCount = hasStar 
    ? tipCount * 2 
    : points;

  if (basePointCount < 3) {
    throw new Error('points/starPoints must give at least 3 vertices');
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
      const outer = i % 2 === 0;
      baseR = outer ? radius : innerRadius;
    }

    const r = baseR * (1 + (rand() * 2 - 1) * irregularity);

    pts.push({
      x: centreX + r * Math.cos(angle),
      y: centreY + r * Math.sin(angle),
    });
  }

  const segs = catmullRomToCubicSegments(pts, tension);

  return {
    centreX,
    centreY,
    tension,
    points: pts,
    segments: segs,
    rand,
  };
}

/**
 * Generate blob background from existing geometry (the outline)
 * @param geom The outline geometry
 * @param options Background options 
 * @returns The SVG path data string
 */
export function generateBlobBackgroundPathFromGeometry(
  geom: BlobGeometry,
  options: BlobBackgroundOptions = {}
): string {
  const { expansion = 0.12, wobble = 0.02 } = options;
  const { centreX, centreY } = geom;

  const expandedPoints: Point[] = geom.points.map((p) => {
    const dx = p.x - centreX;
    const dy = p.y - centreY;

    const jitter = (geom.rand() * 2 - 1) * wobble;
    const scale = 1 + expansion + jitter;

    return {
      x: centreX + dx * scale,
      y: centreY + dy * scale,
    };
  });

  const segs = catmullRomToCubicSegments(
    expandedPoints,
    geom.tension
  );

  return buildClosedPath(segs);
}

/**
 * Generate blob background path from BlobOptions
 * @param blobOptions Blob options
 * @param backgroundOptions Background options
 * @returns The SVG path data string
 */
export function generateBlobBackgroundPath(
  blobOptions: BlobOptions,
  backgroundOptions: BlobBackgroundOptions = {}
): string {
  const geom = generateBlobGeometry(blobOptions);
  return generateBlobBackgroundPathFromGeometry(geom, backgroundOptions);
}
