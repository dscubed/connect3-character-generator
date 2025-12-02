/* eslint-disable react-hooks/purity */
import React, { useMemo } from "react";
import {
  BlobOptions,
  generateBlobPath,
  generateBlobBackgroundPath,
} from "@/lib/blob";
import { BlobFace } from "./BlobFace";
import { BlobBackground } from "./BlobBackground";
import { createRng } from "@/lib/utils";

const viewBoxScale = 1.25;

export const BlobCharacter: React.FC<{
  size?: number;
  seed?: number | string;
}> = ({ size = 120, seed }) => {
  const strokeWidth = 8;
  const radius = (size - strokeWidth * 2) / 2;

  const { facePath, backgroundPath } = useMemo(() => {
    // Use a dedicated seed for the shape geometry so both layers share it
    const shapeSeed = seed ?? Math.random().toString(36).substring(2, 8);
    const rand = createRng(shapeSeed);

    const generateStar = rand() < 0.2;

    const baseConfig: BlobOptions = {
      radius,
      centreX: size / 2,
      centreY: size / 2,
      irregularity: 0.1,
      angleNoise: 0.1,
      tension: 1,
      gap: rand() > 0.5,
      seed: shapeSeed, // important: same seed for face + background geometry
    };

    if (generateStar) {
      baseConfig.starPoints = 4 + Math.floor(rand() * 3); // 4–6
      baseConfig.starInset = 0.2 + rand() * 0.2;
      baseConfig.gapSize = rand() * 0.4 + 0.2;
    } else {
      baseConfig.points = 3 + Math.floor(rand() * 3); // 3–5
      baseConfig.gapSize = rand() * 0.15 + 0.15;
    }

    // Foreground outline
    const facePath = generateBlobPath(baseConfig);

    // Background: same underlying shape, no gap, slightly bigger & wobbly
    const backgroundPath = generateBlobBackgroundPath(
      { ...baseConfig, gap: false }, // force closed
      {
        expansion: 0.15,
        wobble: 0.1,
      }
    );

    return { facePath, backgroundPath };
  }, [radius, size, seed]);

  return (
    <div style={{ position: "relative", width: size, height: size }} className="border-blue-500 border">
      <div style={{ position: "absolute", inset: 0 }}>
        <BlobBackground size={size} path={backgroundPath} viewBoxScale={viewBoxScale} />
      </div>
      <div style={{ position: "absolute", inset: 0 }}>
        <BlobFace size={size} path={facePath} strokeWidth={strokeWidth} viewBoxScale={viewBoxScale} />
      </div>
    </div>
  );
};
