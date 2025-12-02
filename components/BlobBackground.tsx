export function BlobBackground({
  size = 120,
  path,
  fill = "#D7F5FF",
  viewBoxScale = 1.5,
}: {
  size?: number;
  path: string;
  fill?: string;
  viewBoxScale?: number;
}) {
  const translate = size * (viewBoxScale - 1) / 2;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size * viewBoxScale} ${size * viewBoxScale}`}>
      <g transform={`translate(${translate}, ${translate})`}>
      <path d={path} fill={fill} />
      </g>
    </svg>
  );
};
