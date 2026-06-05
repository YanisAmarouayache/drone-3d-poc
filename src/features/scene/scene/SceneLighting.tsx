export function SceneLighting() {
  return (
    <>
      <ambientLight intensity={0.28} />
      <directionalLight position={[-650, 840, 320]} intensity={1.85} castShadow />
      <hemisphereLight args={["#9fb3c3", "#3f2f24", 0.52]} />
    </>
  );
}
