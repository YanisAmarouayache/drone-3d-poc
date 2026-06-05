import type { HeightGrid } from "../../simulation/model/types";
import { terrainConfig } from "../../../shared/config/simulationConfig";

function seededNoise(x: number, z: number, seed: number) {
  const value = Math.sin(x * 12.9898 + z * 78.233 + seed * 37.719) * 43758.5453;
  return value - Math.floor(value);
}

function smoothNoise(x: number, z: number, seed: number) {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const tx = x - x0;
  const tz = z - z0;
  const fadeX = tx * tx * (3 - 2 * tx);
  const fadeZ = tz * tz * (3 - 2 * tz);

  const a = seededNoise(x0, z0, seed);
  const b = seededNoise(x0 + 1, z0, seed);
  const c = seededNoise(x0, z0 + 1, seed);
  const d = seededNoise(x0 + 1, z0 + 1, seed);
  const bottom = a + (b - a) * fadeX;
  const top = c + (d - c) * fadeX;
  return bottom + (top - bottom) * fadeZ;
}

function fractalNoise(x: number, z: number, seed: number) {
  let total = 0;
  let amplitude = 1;
  let frequency = 1;
  let norm = 0;

  for (let octave = 0; octave < 5; octave += 1) {
    total += smoothNoise(x * frequency, z * frequency, seed + octave * 11) * amplitude;
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }

  return total / norm;
}

export function generateHeightGrid(
  size = terrainConfig.segments + 1,
  seed = terrainConfig.seed,
): HeightGrid {
  const values = new Float32Array(size * size);

  for (let z = 0; z < size; z += 1) {
    for (let x = 0; x < size; x += 1) {
      const nx = x / (size - 1) - 0.5;
      const nz = z / (size - 1) - 0.5;
      const mountainNoise = fractalNoise(nx * 5.5 + 4, nz * 5.5 - 2, seed);
      const ridge = Math.pow(1 - Math.abs(Math.sin((nx * 2.1 + nz * 1.45) * Math.PI)), 2.5);
      const canyon = Math.exp(-Math.pow(nx * 5.5 + Math.sin(nz * 7) * 0.45, 2)) * 0.55;
      const mesa = Math.pow(Math.max(0, mountainNoise - 0.38), 1.8) * 2.2;
      const height01 = Math.max(0, Math.min(1, mountainNoise * 0.42 + ridge * 0.42 + mesa - canyon));
      const elevation =
        terrainConfig.minElevation +
        height01 * (terrainConfig.maxElevation - terrainConfig.minElevation);
      values[z * size + x] = elevation;
    }
  }

  return { size, values };
}
