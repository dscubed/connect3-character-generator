import { useMemo } from "react";
import {
  BlobOptions,
  generateBlobPath,
  generateBlobBackgroundPath,
  BlobGeometry,
  generateBlobGeometry,
  generateBlobBackgroundPathFromGeometry,
  Point,
} from "@/lib/blob";
import { BlobFace } from "./BlobFace";
import { BlobBackground } from "./BlobBackground";
import { BlobEyes, EyeId } from "./BlobEyes";
import { createRng, isPointInPolygon, minDistanceToPolygonEdges } from "@/lib/utils";

// How much to scale the SVG viewBox to provide padding around the blob
// This accomodates for stretching and expansion of the blob shape
const viewBoxScale = 1.2;

// The blob's stroke width
const strokeWidth = 8;

// How much to scale the eyes so the stroke width matches the blob's stroke width
const baseEyeScaleMultiplier = 1.5;

// Background colors
// const backgroundColors = [
//   "#D9D0FB",
//   "#D8FCE2",
//   "#FAF7D4",
//   "#D8F4FB",
//   "#F9DFD2",
//   "#F7D2E0"
// ];

// Darker alternatives
const backgroundColors = [
  "#DCD1FF",
  "#B2FFCD",
  "#FFF4A1",
  "#ACF1FF",
  "#FFCDB7",
  "#FFB4CF"
]

/**
 * Check if both eyes (given anchor point and separation) are inside the polygon
 * @param poly Points defining the polygon
 * @param anchor Position of the eye group
 * @param separation Distance between eyes
 * @param groupRotationDeg Rotation of the eye group
 * @param margin Margin to maintain from polygon edges
 * @returns True if inside, else false
 */
function eyesInsidePolygon(
  poly: Point[],
  anchor: Point,
  separation: number,
  groupRotationDeg: number,
  margin: number
): boolean {
  const pts = poly;

  const halfSep = separation / 2;
  const angle = (groupRotationDeg * Math.PI) / 180;

  const sin = Math.sin(angle);
  const cos = Math.cos(angle);

  const rotate = (p: Point): Point => ({
    x: p.x * cos - p.y * sin,
    y: p.x * sin + p.y * cos,
  });

  const leftLocal: Point = { x: -halfSep, y: 0 };
  const rightLocal: Point = { x: halfSep, y: 0 };

  const leftRot = rotate(leftLocal);
  const rightRot = rotate(rightLocal);

  const leftCentre: Point = {
    x: anchor.x + leftRot.x,
    y: anchor.y + leftRot.y,
  };

  const rightCentre: Point = {
    x: anchor.x + rightRot.x,
    y: anchor.y + rightRot.y,
  };

  if (
    !isPointInPolygon(leftCentre, pts) ||
    !isPointInPolygon(rightCentre, pts)
  ) {
    return false;
  }

  const leftDist = minDistanceToPolygonEdges(leftCentre, pts);
  const rightDist = minDistanceToPolygonEdges(rightCentre, pts);

  return leftDist >= margin && rightDist >= margin;
}

/**
 * Move the eye-pair anchor along a down-left direction, but walk backwards
 * until both eye centres are inside the blob.
 * @param eyePoly Points defining the polygon for eye placement
 * @param baseAnchor Base position of the eyes
 * @param radius Base size of the blob
 * @param eyeShiftMaxFactor Max shift from base anchor as fraction of radius
 * @param separation Distance between eyes
 * @param groupRotationDeg How much the eye group is rotated
 * @param margin Gap to maintain from polygon edges
 * @returns Final eye anchor position
 */
function computeCollisionAwareEyeAnchor(
  eyePoly: Point[],
  baseAnchor: Point,
  radius: number,
  eyeShiftMaxFactor: number,
  separation: number,
  groupRotationDeg: number,
  margin: number
): Point {
  const maxOffset = radius * eyeShiftMaxFactor;
  if (maxOffset <= 0) return baseAnchor;

  let dir: Point = { x: -0.6, y: 0.9 };
  const len = Math.hypot(dir.x, dir.y) || 1;
  dir = { x: dir.x / len, y: dir.y / len };

  const steps = 25;

  for (let i = steps; i >= 0; i--) {
    const t = (i / steps) * maxOffset;

    const anchor: Point = {
      x: baseAnchor.x + dir.x * t,
      y: baseAnchor.y + dir.y * t,
    };

    if (eyesInsidePolygon(eyePoly, anchor, separation, groupRotationDeg, margin)) {
      return anchor;
    }
  }

  return baseAnchor;
}

/**
 * Build a separate convex polygon for eye placement, shrinking possible placement area
 * if the blob is a star shape, to avoid eyes overlapping sharp inner vertices.
 * @param geom BlobGeometry object representing the blob's geometry
 * @param isStar Whether the blob is a star shape
 * @param innerShrinkFactor Factor by which to shrink the inner vertices
 * @returns Point[] representing the polygon for eye placement
 */
function buildEyePolygon(
  geom: BlobGeometry,
  isStar: boolean,
  innerShrinkFactor: number
): Point[] {
  if (!isStar) {
    return geom.points;
  }

  const f = innerShrinkFactor;
  const cx = geom.centreX;
  const cy = geom.centreY;

  return geom.points.map(p => ({
    x: cx + (p.x - cx) * f,
    y: cy + (p.y - cy) * f,
  }));
}

/**
 * This function stretches a blob geometry anisotropically along a given angle.
 * @param geom The original BlobGeometry to stretch
 * @param stretchFactor How much to stretch (e.g., 1.2 for 20% stretch)
 * @param angleRad Angle in radians along which to stretch the blob
 * @returns The stretched BlobGeometry
 */
function stretchGeometry(
  geom: BlobGeometry,
  stretchFactor: number,
  angleRad: number
): BlobGeometry {
  const { centreX, centreY, points, tension, rand } = geom;

  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);

  // Anisotropic scale: stretch along local X, keep Y
  const sx = stretchFactor;
  const sy = 1;

  const stretchedPoints: Point[] = points.map((p) => {
    const dx = p.x - centreX;
    const dy = p.y - centreY;

    // Rotate INTO local coordinates: R(-θ) · (p - c)
    // R(-θ) = [cosθ  sinθ; -sinθ  cosθ]
    const rx = cosA * dx + sinA * dy;
    const ry = -sinA * dx + cosA * dy;

    // Scale in local space
    const sxRx = rx * sx;
    const syRy = ry * sy;

    // Rotate BACK to world space: R(θ)
    // R(θ) = [cosθ  -sinθ; sinθ  cosθ]
    const fx = cosA * sxRx - sinA * syRy;
    const fy = sinA * sxRx + cosA * syRy;

    return {
      x: centreX + fx,
      y: centreY + fy,
    };
  });

  return {
    centreX,
    centreY,
    points: stretchedPoints,
    segments: [], // Value not needed
    tension,
    rand,
  };
}

export interface BlobCharacterProps {
  seed?: number | string;

  // SVG display dimensions
  width?: number;
  height?: number;

  // Position within a larger SVG
  x?: number;
  y?: number;

  // Virtual size of the blob canvas
  size?: number;

  // Optional eye configuration

  // Allowed eye svg pairings, e.g. [[1,1],[1,2],...]
  eyePairs?: [EyeId, EyeId][];

  // Eye group base rotation angle
  eyeAngleDeg?: number;

  // Eye group extra rotation angle
  eyeAngleJitterDeg?: number;

  // Separation as fraction of radius
  eyeSeparationFactor?: number;

  // Vertical offset from centre in radii
  eyeVerticalOffsetFactor?: number;

  // Min max scale
  eyeBaseScale?: number;
  eyeScaleJitter?: number;

  // Max individual eye rotation jitter
  eyeRotationJitterDeg?: number;

  // Max shift from base anchor as fraction of radius
  eyeShiftMaxFactor?: number;
}

export function BlobCharacter({
  width = 100,
  height = 100,
  x = 0,
  y = 0,
  size = 120,
  seed,
  eyePairs,
  eyeAngleDeg = 20,
  eyeAngleJitterDeg = 6,
  eyeSeparationFactor = 0.45,
  eyeVerticalOffsetFactor = 0,
  eyeBaseScale = 0.28,
  eyeScaleJitter = 0.06,
  eyeRotationJitterDeg = 8,
  eyeShiftMaxFactor = 0.5,
}: BlobCharacterProps) {
  const radius = (size - strokeWidth * 2) / 2;

  const { facePath, backgroundPath, eyesConfig, randomColor } = useMemo(() => {
    // eslint-disable-next-line react-hooks/purity
    const shapeSeed = seed ?? Math.floor(Math.random() * 1e9);
    const rand = createRng(shapeSeed);

    // Whether to generate a star or normal convex blob
    const generateStar = rand() < 0.2;

    const baseConfig: BlobOptions = {
      radius,
      centreX: size / 2,
      centreY: size / 2,
      irregularity: 0.1,
      angleNoise: 0.1,
      tension: 1,
      gap: rand() > 0.5,
      seed: shapeSeed,
    };

    if (generateStar) {
      baseConfig.starPoints = 4 + Math.floor(rand() * 2);
      baseConfig.starInset = 0.2 + rand() * 0.2;
      baseConfig.gapSize = rand() * 0.2 + 0.5;
      baseConfig.tension = 1.2;
    } else {
      baseConfig.points = 3 + Math.floor(rand() * 3);
      baseConfig.gapSize = rand() * 0.1 + 0.2;
    }

    const facePath = generateBlobPath(baseConfig);

    let backgroundPath: string;

    /**
     * Generate the background shape (no gap)
     */

    if (generateStar) {
      const baseGeom = generateBlobGeometry({
        ...baseConfig,
        gap: false,
      });

      // Choose a random stretch angle (deterministic from geom.rand)
      const angleRad = baseGeom.rand() * Math.PI * 2;

      // How much to stretch
      const stretchFactor = 1.18;

      // For star shapes, stretch the geometry instead of using expansion
      // This prevents the formation of extreme cusps
      const stretchedGeom = stretchGeometry(baseGeom, stretchFactor, angleRad);

      backgroundPath = generateBlobBackgroundPathFromGeometry(stretchedGeom, {
        expansion: 0,
        wobble: 0.03,
      });
    } else {
      // Apply expansion for convex blobs
      backgroundPath = generateBlobBackgroundPath(
        { ...baseConfig, gap: false },
        {
          expansion: 0.12,
          wobble: 0.03,
        }
      );
    }

    /**
     * Eyes
     */

    // Choose eye pair
    const defaultPairs: [EyeId, EyeId][] = [
      [1, 1],
      [1, 2],
      [2, 1],
      [2, 2],
      [3, 3],
    ];

    const pairs = eyePairs && eyePairs.length > 0 
      ? eyePairs 
      : defaultPairs;

    const chosenPair = pairs[Math.floor(rand() * pairs.length)];
    const [leftType, rightType] = chosenPair;

    const groupRotationDeg = eyeAngleDeg + (rand() * 2 - 1) * eyeAngleJitterDeg;

    const baseScale = eyeBaseScale * (1 + (rand() * 2 - 1) * eyeScaleJitter);
    const leftScale = baseScale * (1 + (rand() * 2 - 1) * eyeScaleJitter * 0.5);
    const rightScale = baseScale * (1 + (rand() * 2 - 1) * eyeScaleJitter * 0.5);

    const leftRotationDeg = (rand() * 2 - 1) * eyeRotationJitterDeg;
    const rightRotationDeg = (rand() * 2 - 1) * eyeRotationJitterDeg;

    const separation = radius * eyeSeparationFactor;

    const baseEyeCentre = {
      x: size / 2,
      y: size / 2 + radius * eyeVerticalOffsetFactor,
    };

    // See how far we can slide the eyes towards lower-left
    const geom: BlobGeometry = generateBlobGeometry(baseConfig);
    const eyePoly = buildEyePolygon(geom, generateStar, 0.6);
    const eyeMargin = radius * 0.15; // Tweak this to adjust eye margin

    const shiftedCentre =
      eyeShiftMaxFactor > 0
        ? computeCollisionAwareEyeAnchor(
            eyePoly,
            baseEyeCentre,
            radius,
            eyeShiftMaxFactor,
            separation,
            groupRotationDeg,
            eyeMargin
          )
        : baseEyeCentre;

    const eyesConfig = {
      centreX: shiftedCentre.x,
      centreY: shiftedCentre.y,
      leftType,
      rightType,
      separation,
      groupRotationDeg,
      leftScale,
      rightScale,
      leftRotationDeg,
      rightRotationDeg,
    };

    const randomColor = backgroundColors[Math.floor(rand() * backgroundColors.length)];

    return { facePath, backgroundPath, eyesConfig, randomColor };
  }, [
    radius,
    size,
    seed,
    eyePairs,
    eyeAngleDeg,
    eyeAngleJitterDeg,
    eyeSeparationFactor,
    eyeVerticalOffsetFactor,
    eyeBaseScale,
    eyeScaleJitter,
    eyeRotationJitterDeg,
    eyeShiftMaxFactor,
  ]);

  const translate = (size * (viewBoxScale - 1)) / 2;

  return (
    <svg
      x={x}
      y={y}
      width={width}
      height={height}
      viewBox={`0 0 ${size * viewBoxScale} ${size * viewBoxScale}`}
      // Bounding box for debugging
      // className="bg-neutral-600"
    >
      <g transform={`translate(${translate}, ${translate})`}>
        <BlobBackground path={backgroundPath} fill={randomColor} />
        <BlobFace path={facePath} strokeWidth={strokeWidth} />
        <BlobEyes
          centreX={eyesConfig.centreX}
          centreY={eyesConfig.centreY}
          leftType={eyesConfig.leftType}
          rightType={eyesConfig.rightType}
          separation={eyesConfig.separation}
          groupRotationDeg={eyesConfig.groupRotationDeg}
          leftScale={eyesConfig.leftScale}
          rightScale={eyesConfig.rightScale}
          leftRotationDeg={eyesConfig.leftRotationDeg}
          rightRotationDeg={eyesConfig.rightRotationDeg}
          baseEyeScaleMultiplier={baseEyeScaleMultiplier}
        />
      </g>
    </svg>
  );
};
