import { clamp } from "./clamp";

export function lerp(start: number, end: number, t: number) {
  return start + (end - start) * t;
}

export function bilinearInterpolate(
  bottomLeft: number,
  bottomRight: number,
  topLeft: number,
  topRight: number,
  tx: number,
  tz: number,
) {
  const clampedTx = clamp(tx, 0, 1);
  const clampedTz = clamp(tz, 0, 1);
  const bottom = lerp(bottomLeft, bottomRight, clampedTx);
  const top = lerp(topLeft, topRight, clampedTx);
  return lerp(bottom, top, clampedTz);
}
