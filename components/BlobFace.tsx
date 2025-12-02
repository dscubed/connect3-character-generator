import React, { useMemo } from "react";
import { BlobOptions, generateBlobPath, createRng } from "@/lib/blob";

export const BlobFace: React.FC<{
  size?: number;
  seed?: number | string;
}> = ({ size = 120, seed }) => {
  const strokeWidth = 8;
  const radius = (size - strokeWidth * 2) / 2;

  const path = useMemo(() => {
    const rand = createRng(seed);
    const generateStar = rand() < 0.2;

    const config: BlobOptions = {
      radius,
      centreX: size / 2,
      centreY: size / 2,
      irregularity: 0.1,
      angleNoise: 0.1,
      tension: 1,
      gap: rand() > 0.5,
      seed,
    }

    if (generateStar) {
      config['starPoints'] = 4 + Math.floor(rand() * 3);
      config['starInset'] = 0.2 + rand() * 0.2;
      config['gapSize'] = rand() * 0.5 + 0.3;
    } else {
      config['points'] = 3 + Math.floor(rand() * 3);
      config['gapSize'] = rand() * 0.15 + 0.15;
    }

    return generateBlobPath(config);
  }, [radius, size, seed]);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
    >
      <path
        d={path}
        fill="none"
        stroke="#16153A"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
