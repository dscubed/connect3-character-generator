export function BlobBackground({ 
  path, 
  fill = "#D7F5FF"
}: {
  path: string;
  fill?: string;
}) {
  return <path d={path} fill={fill} />;
};