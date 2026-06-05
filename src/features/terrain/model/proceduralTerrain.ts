import { clamp, lerp } from "../../../shared/math";
import type { TerrainModel } from "../../simulation/model/types";

export const terrainConfig = {
  seed: 42,
  widthMeters: 3600,
  depthMeters: 3600,
  minElevation: 690,
  maxElevation: 1360,
};

function seededNoise(x: number, z: number, seed: number) {
  const value = Math.sin(x * 12.9898 + z * 78.233 + seed * 37.719) * 43758.5453;
  return value - Math.floor(value);
}

function smoothNoise(x: number, z: number, seed: number) {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const tx = x - x0;
  const tz = z - z0;
  const fx = tx * tx * (3 - 2 * tx);
  const fz = tz * tz * (3 - 2 * tz);
  const a = seededNoise(x0, z0, seed);
  const b = seededNoise(x0 + 1, z0, seed);
  const c = seededNoise(x0, z0 + 1, seed);
  const d = seededNoise(x0 + 1, z0 + 1, seed);
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fz);
}

function fractalNoise(x: number, z: number, seed: number) {
  let total = 0;
  let amp = 1;
  let freq = 1;
  let norm = 0;
  for (let octave = 0; octave < 6; octave += 1) {
    total += smoothNoise(x * freq, z * freq, seed + octave * 19) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return total / norm;
}

function ridgeNoise(x: number, z: number, seed: number) {
  return 1 - Math.abs(fractalNoise(x, z, seed) * 2 - 1);
}

function smoothstep(edge0: number, edge1: number, value: number) {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function getProceduralElevation(x: number, z: number, seed = terrainConfig.seed) {
  const nx = x / terrainConfig.widthMeters;
  const nz = z / terrainConfig.depthMeters;
  const broad = fractalNoise(nx * 3.1 + 8, nz * 3.1 - 3, seed);
  const ridge = Math.pow(ridgeNoise(nx * 7.2 + 2, nz * 7.2 - 5, seed + 17), 2.1);
  const mesa = Math.pow(smoothstep(0.48, 0.72, broad), 1.45);
  const canyonPath = nx * 5.2 + Math.sin(nz * 8.2) * 0.5 + Math.sin(nz * 18) * 0.12;
  const canyon = Math.exp(-canyonPath * canyonPath) * 0.5;
  const occluder = Math.exp(-Math.pow(nx * 7 + 0.55, 2) - Math.pow(nz * 7 + 1.65, 2)) * 0.36;
  const terraces = Math.floor((broad * 0.65 + ridge * 0.35) * 11) / 11;
  const height01 = clamp(broad * 0.22 + ridge * 0.24 + mesa * 0.45 + terraces * 0.1 + occluder - canyon, 0, 1);
  return terrainConfig.minElevation + height01 * (terrainConfig.maxElevation - terrainConfig.minElevation);
}

export function createTerrainModel(): TerrainModel {
  return {
    ...terrainConfig,
    getElevation: getProceduralElevation,
  };
}
