// The HAJIB doorway: an open arch with five voice bars. It never animates on its own; pass
// live only while a real call is in progress.
export function Doorway({ size = 24, live = false, fill = "#00B89C", bar = "#04201B", className }: { size?: number; live?: boolean; fill?: string; bar?: string; className?: string }) {
  const five = size >= 40;
  const bars: Array<[number, number]> = five ? [[10.6, 6], [14.8, 11], [19, 16], [23.2, 11], [27.4, 6]] : [[13.3, 8], [18.4, 14], [23.5, 8]];
  const w = five ? 2.8 : 3.2;
  return (
    <svg viewBox="0 0 40 48" width={size} height={size * 1.2} aria-hidden className={`hj-door shrink-0 ${className ?? ""}`} data-live={live}>
      <path d="M4 48V20a16 16 0 0 1 32 0v28z" fill={fill} />
      {bars.map(([x, h]) => (
        <rect key={x} x={x} y={38 - h} width={w} height={h} rx={w / 2} fill={bar} />
      ))}
    </svg>
  );
}
