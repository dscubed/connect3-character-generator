import React from "react";

const EYE_COLOUR = "#14103A";

/**
 * Eye shapes in SVG path data format.
 */

const EYE1 = {
  d: "M5.75837 17.2217C2.38255 16.5758 -4.21886 8.17094 5.87158 3.45383C10.9168 1.09528 18.1318 -0.759792 25.7432 1.57764C32.9214 3.78204 36.285 8.51109 36.9032 12.2995C37.4997 15.9544 32.4727 18.0774 30.0465 17.3582C27.6204 16.639 24.5414 15.6188 20.0921 14.9689C15.6428 14.319 8.45903 17.7384 5.75837 17.2217Z",
  w: 38,
  h: 18,
};

const EYE2 = {
  d: "M17.4199 23.1272C17.4451 27.8886 13.6265 31.7796 8.8655 31.8439C4.04898 31.9089 0.102538 28.036 0.0770013 23.2191L0.000122917 8.71758C-0.0251197 3.95608 3.79369 0.0649085 8.55483 0.000783215C13.3713 -0.0640872 17.3176 3.80886 17.3431 8.6257L17.4199 23.1272Z",
  w: 18,
  h: 32,
};

const EYE3 = {
  d: "M0.731426 4.48454C3.77719 -7.04334 44.3784 9.13596 41.4354 18.9762C38.4924 28.8164 7.65018 37.9395 5.54459 27.7574C3.43899 17.5753 22.5498 21.7386 24.1386 17.0221C25.7274 12.3056 -2.31434 16.0124 0.731426 4.48454Z",
  w: 43,
  h: 33,
};

const META: Record<EyeId, { d: string; w: number; h: number }> = {
  1: EYE1,
  2: EYE2,
  3: EYE3,
};

export type EyeId = 1 | 2 | 3;

export interface BlobEyesProps {
  size?: number;
  centreX: number;
  centreY: number;

  leftType: EyeId;
  rightType: EyeId;

  separation: number;
  groupRotationDeg: number;

  leftScale: number;
  rightScale: number;

  leftRotationDeg: number;
  rightRotationDeg: number;

  viewBoxScale?: number;

  // How much to scale the individual eye svgs
  baseEyeScaleMultiplier?: number;
}

function EyeShape({
  type,
  x,
  y,
  scale,
  rotationDeg,
  mirrored,
  baseEyeScaleMultiplier,
}: {
  type: EyeId;
  x: number;
  y: number;
  scale: number;
  rotationDeg: number;
  mirrored?: boolean;
  baseEyeScaleMultiplier: number;
}) {
  const m = META[type];
  const cx = m.w / 2;
  const cy = m.h / 2;

  const finalScale = scale * baseEyeScaleMultiplier;

  const sx = mirrored ? -finalScale : finalScale;
  const sy = finalScale;

  return (
    <g
      transform={`
        translate(${x} ${y})
        rotate(${rotationDeg})
        scale(${sx} ${sy})
        translate(${-cx} ${-cy})
      `}
    >
      <path d={m.d} fill={EYE_COLOUR} stroke={EYE_COLOUR} />
    </g>
  );
}

export const BlobEyes: React.FC<BlobEyesProps> = ({
  size = 120,
  centreX,
  centreY,
  leftType,
  rightType,
  separation,
  groupRotationDeg,
  leftScale,
  rightScale,
  leftRotationDeg,
  rightRotationDeg,
  viewBoxScale = 1.5,
  baseEyeScaleMultiplier = 1.5,
}) => {
  const halfSep = separation / 2;

  const translate = (size * (viewBoxScale - 1)) / 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size * viewBoxScale} ${size * viewBoxScale}`}
    >
      <g transform={`translate(${translate}, ${translate})`}>
        <g transform={`translate(${centreX} ${centreY}) rotate(${groupRotationDeg})`}>
          {/* Left */}
          <EyeShape
            type={leftType}
            x={-halfSep}
            y={0}
            scale={leftScale}
            rotationDeg={leftRotationDeg}
            mirrored={false}
            baseEyeScaleMultiplier={baseEyeScaleMultiplier}
          />

          {/* Right */}
          <EyeShape
            type={rightType}
            x={halfSep}
            y={0}
            scale={rightScale}
            rotationDeg={rightRotationDeg}
            mirrored={true}
            baseEyeScaleMultiplier={baseEyeScaleMultiplier}
          />
        </g>
      </g>
    </svg>
  );
};
