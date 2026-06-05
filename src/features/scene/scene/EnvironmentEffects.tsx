import { Sky } from "@react-three/drei";

export function EnvironmentEffects() {
  return (
    <>
      <Sky sunPosition={[-900, 420, 220]} turbidity={9} rayleigh={0.55} mieCoefficient={0.012} mieDirectionalG={0.78} />
      <fog attach="fog" args={["#111827", 1180, 4200]} />
      <color attach="background" args={["#080d16"]} />
    </>
  );
}
