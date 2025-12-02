export function BlobFace({
  path,
  strokeWidth = 8,
}: {
  path: string;
  strokeWidth?: number;
}) {
  return (
    <path
      d={path}
      fill="none"
      stroke="#16153A"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
};