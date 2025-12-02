"use client";

import { BlobCharacter } from "@/components/BlobCharacter";
import { useRef, Suspense } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";

const itemSize = 64;
const gap = 16;
const padding = 32;
const cols = 20;
const count = 300;

function BlobGrid() {
  const svgRef = useRef<SVGSVGElement>(null);
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const seedParam = searchParams.get("seed");
  const currentSeed = seedParam || "1";

  function copySvg() {
    if (svgRef.current) {
      const svgData = svgRef.current.outerHTML;
      navigator.clipboard.writeText(svgData).then(() => {
        alert("SVG copied to clipboard!");
      });
    }
  }

  function randomise() {
    const newSeed = Math.floor(Math.random() * 1000000);
    const params = new URLSearchParams(searchParams.toString());
    params.set("seed", newSeed.toString());
    router.push(`${pathname}?${params.toString()}`);
  }

  const gridWidth = padding * 2 + cols * itemSize + (cols - 1) * gap;
  const rows = Math.ceil(count / cols);
  const gridHeight = padding * 2 + rows * itemSize + (rows - 1) * gap;

  return (
    <main>
      <div className="sticky inset-0 bg-white/80 backdrop-blur-md mb-4 flex items-center gap-4 p-8">
        <button
          onClick={randomise}
          className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700 transition-colors"
        >
          Randomise
        </button>
        <button
          onClick={copySvg}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
        >
          Copy Grid as SVG
        </button>

        <p className="text-sm text-gray-600">
          Click any character to copy its SVG source.
        </p>
      </div>

      <div className="overflow-auto">
        <svg
          ref={svgRef}
          width={gridWidth}
          height={gridHeight}
          viewBox={`0 0 ${gridWidth} ${gridHeight}`}
          xmlns="http://www.w3.org/2000/svg"
        >
          {Array.from({ length: count }).map((_, i) => {
            const col = i % cols;
            const row = Math.floor(i / cols);
            const x = padding + col * (itemSize + gap);
            const y = padding + row * (itemSize + gap);

            return (
              <g
                key={i}
                onClick={(e) => {
                  e.stopPropagation();
                  const svg = e.currentTarget.firstElementChild;
                  if (svg) {
                    const cleanSvg = svg.outerHTML
                      .replace(/\s+x="[^"]*"/, "")
                      .replace(/\s+y="[^"]*"/, "");
                    navigator.clipboard.writeText(cleanSvg).then(() => {
                      console.log(`Copied character ${i}`);
                    });
                  }
                }}
                className="cursor-pointer hover:opacity-75 transition-opacity"
              >
                <BlobCharacter seed={`${currentSeed}-${i}`} width={itemSize} height={itemSize} x={x} y={y} />
              </g>
            );
          })}
        </svg>
      </div>
    </main>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<></>}>
      <BlobGrid />
    </Suspense>
  );
}
