import React from "react";

export const BlobFace: React.FC<{
  size?: number;
  path: string;
  strokeWidth?: number;
  viewBoxScale?: number;
}> = ({ size = 120, path, strokeWidth = 8, viewBoxScale = 1.5 }) => {
  const translate = size * (viewBoxScale - 1) / 2;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size * viewBoxScale} ${size * viewBoxScale}`}>
      <g transform={`translate(${translate}, ${translate})`}>
      <path
        d={path}
        fill="none"
        stroke="#16153A"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      </g>
    </svg>
  );
};
