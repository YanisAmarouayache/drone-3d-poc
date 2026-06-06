import {
  Cartesian3,
  Cartographic,
  Ellipsoid,
  Matrix4,
  Transforms,
} from "cesium";
import type { Vec3 } from "../../shared/math";

export const originCartographic = Cartographic.fromDegrees(35.4206, 29.5321, 720);
export const originCartesian = Ellipsoid.WGS84.cartographicToCartesian(originCartographic);
export const enuToFixedFrame = Transforms.eastNorthUpToFixedFrame(originCartesian);
export const fixedToEnuFrame = Matrix4.inverse(enuToFixedFrame, new Matrix4());

const enuOrderScratch = new Cartesian3();

// Sim uses { x: east, y: up, z: north }. Cesium ENU is (east, north, up).
// Swap once, in one place, so callers never re-implement the convention.
export function enuToCartesian(position: Vec3, result?: Cartesian3) {
  enuOrderScratch.x = position.x;
  enuOrderScratch.y = position.z;
  enuOrderScratch.z = position.y;
  return Matrix4.multiplyByPoint(enuToFixedFrame, enuOrderScratch, result ?? new Cartesian3());
}

export function enuScalarToCartesian(x: number, z: number, y: number, result?: Cartesian3) {
  return enuToCartesian({ x, y, z }, result);
}

export function enuToLocalCartesian(position: Vec3, result?: Cartesian3) {
  const out = result ?? new Cartesian3();
  out.x = position.x;
  out.y = position.z;
  out.z = position.y;
  return out;
}

export function localHeadingFromVelocity(velocity: Pick<Vec3, "x" | "z">) {
  return Math.atan2(velocity.x, velocity.z);
}
