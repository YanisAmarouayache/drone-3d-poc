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

export function enuToCartesian(position: Vec3) {
  return Matrix4.multiplyByPoint(
    enuToFixedFrame,
    new Cartesian3(position.x, position.z, position.y),
    new Cartesian3(),
  );
}

export function enuScalarToCartesian(x: number, z: number, y: number) {
  return enuToCartesian({ x, y, z });
}

export function localHeadingFromVelocity(velocity: Pick<Vec3, "x" | "z">) {
  return Math.atan2(velocity.x, velocity.z);
}
