import { useRef } from "react";
import { useCesiumSimulation } from "./useCesiumSimulation";

function formatMeters(value: number) {
  return `${Math.round(value)}m`;
}

function formatSpeed(value: number) {
  return `${Math.round(value)}m/s`;
}

function formatFps(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "--";
  return `${Math.round(value)}`;
}

export function CesiumC2App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const {
    snapshot,
    terrain,
    paused,
    showLos,
    showTrails,
    fps,
    tilesetError,
    droneCount,
    setPaused,
    setShowLos,
    setShowTrails,
    reset,
    addDrones,
    resetDroneCount,
  } = useCesiumSimulation({ containerRef });

  return (
    <main className="app-shell">
      <div ref={containerRef} className="cesium-root" />
      <section className="hud hud-left">
        <header className="mission-card">
          <p>DRONE C2 / CESIUM 3D TILES</p>
          <h1>Mountain Desert Airspace Monitor</h1>
          <span>Local 3D Tiles terrain + deterministic ENU simulation</span>
        </header>
        <div className="panel">
          <div className="panel-title">Track File</div>
          <div className="track-header">
            <span>CALLSIGN</span>
            <span>SPD</span>
            <span>MSL</span>
            <span>AGL</span>
            <span>NFZ</span>
            <span>LOS</span>
          </div>
          {snapshot.drones.map((drone) => {
            const terrainY = terrain.getElevation(drone.position.x, drone.position.z);
            const speed = Math.hypot(drone.velocity.x, drone.velocity.z);
            const agl = drone.position.y - terrainY;
            const aglCritical = agl < drone.desiredAGL * 0.5;
            return (
              <div className="track-row" key={drone.id}>
                <span><i style={{ background: drone.color }} />{drone.label}</span>
                <span>{formatSpeed(speed)}</span>
                <span>{formatMeters(drone.position.y)}</span>
                <span className={aglCritical ? "warn" : ""}>{formatMeters(agl)}</span>
                <span className={drone.breach ? "bad" : "ok"}>{drone.breach ? "VIOL" : "CLR"}</span>
                <span className={drone.losClear ? "ok" : "warn"}>{drone.losClear ? "CLR" : "BLK"}</span>
              </div>
            );
          })}
        </div>
      </section>
      <section className="hud hud-right">
        <div className="panel status-panel">
          <div className="panel-title">Simulation</div>
          <div><span>TIME</span><b>T+{snapshot.timeSeconds.toFixed(1)}s</b></div>
          <div><span>FPS</span><b>{formatFps(fps)}</b></div>
          <div><span>DRONES</span><b>{droneCount}</b></div>
          <div><span>NFZ</span><b>{snapshot.noFlyZone.id}</b></div>
          <div><span>RENDERER</span><b>CESIUM</b></div>
          <div><span>TILES</span><b>{tilesetError ? "MISSING" : "LOCAL"}</b></div>
        </div>
        <div className="controls">
          <button onClick={() => setPaused(!paused)}>{paused ? "RESUME" : "PAUSE"}</button>
          <button onClick={reset}>RESET</button>
          <button onClick={() => setShowLos(!showLos)}>{showLos ? "HIDE LOS" : "SHOW LOS"}</button>
          <button onClick={() => setShowTrails(!showTrails)}>{showTrails ? "HIDE TRAILS" : "SHOW TRAILS"}</button>
          <button onClick={() => addDrones(5)}>+5 DRONES</button>
          <button onClick={() => addDrones(20)}>+20 DRONES</button>
          <button onClick={resetDroneCount}>RESET COUNT</button>
        </div>
      </section>
      <section className="event-strip">
        {tilesetError
          ? `TILESET LOAD FAILED — run \`npm run generate:tiles\``
          : snapshot.drones.some((drone) => drone.breach)
            ? `NFZ VIOLATION: ${snapshot.drones.filter((drone) => drone.breach).map((drone) => drone.label).join(", ")}`
            : "NO ACTIVE NFZ VIOLATION / LOS CHECKS AT 5HZ / TELEMETRY SNAPSHOT AT 10HZ"}
      </section>
    </main>
  );
}
