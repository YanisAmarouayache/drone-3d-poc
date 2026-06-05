import { OrbitControls, PerspectiveCamera } from "@react-three/drei";

export function CameraRig() {
  return (
    <>
      <PerspectiveCamera makeDefault position={[1180, 1040, 1380]} fov={42} />
      <OrbitControls
        target={[80, 160, -40]}
        enableDamping
        dampingFactor={0.08}
        maxPolarAngle={Math.PI * 0.46}
        minDistance={520}
        maxDistance={3600}
      />
    </>
  );
}
