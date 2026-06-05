export type Vec3 = {
  x: number;
  y: number;
  z: number;
};

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export function distance2D(a: Pick<Vec3, "x" | "z">, b: Pick<Vec3, "x" | "z">) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function length2D(v: Pick<Vec3, "x" | "z">) {
  return Math.hypot(v.x, v.z);
}

export function normalize2D(v: Vec3): Vec3 {
  const length = length2D(v);
  if (length === 0) return { x: 0, y: 0, z: 0 };
  return { x: v.x / length, y: 0, z: v.z / length };
}

export function clampLength2D(v: Vec3, max: number): Vec3 {
  const length = length2D(v);
  if (length === 0 || length <= max) return v;
  const ratio = max / length;
  return { x: v.x * ratio, y: v.y, z: v.z * ratio };
}
