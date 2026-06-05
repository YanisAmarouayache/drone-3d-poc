import type { Vec3 } from "../types/geometry";

export function vec3(x = 0, y = 0, z = 0): Vec3 {
  return { x, y, z };
}

export function add(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function subtract(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function scale(v: Vec3, scalar: number): Vec3 {
  return { x: v.x * scalar, y: v.y * scalar, z: v.z * scalar };
}

export function length2D(v: Pick<Vec3, "x" | "z">) {
  return Math.hypot(v.x, v.z);
}

export function length3D(v: Vec3) {
  return Math.hypot(v.x, v.y, v.z);
}

export function distance2D(a: Pick<Vec3, "x" | "z">, b: Pick<Vec3, "x" | "z">) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function normalize2D(v: Vec3): Vec3 {
  const length = length2D(v);
  if (length === 0) {
    return vec3();
  }
  return { x: v.x / length, y: 0, z: v.z / length };
}

export function clampLength2D(v: Vec3, maxLength: number): Vec3 {
  const currentLength = length2D(v);
  if (currentLength <= maxLength || currentLength === 0) {
    return v;
  }
  const factor = maxLength / currentLength;
  return { x: v.x * factor, y: v.y, z: v.z * factor };
}

export function cloneVec3(v: Vec3): Vec3 {
  return { x: v.x, y: v.y, z: v.z };
}
