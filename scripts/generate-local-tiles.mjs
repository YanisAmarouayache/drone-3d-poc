import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const outDir = join(process.cwd(), "public", "tilesets", "desert-local");
const terrainConfig = {
  seed: 42,
  widthMeters: 3600,
  depthMeters: 3600,
  minElevation: 690,
  maxElevation: 1360,
  segments: 160,
};

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function seededNoise(x, z, seed) {
  const value = Math.sin(x * 12.9898 + z * 78.233 + seed * 37.719) * 43758.5453;
  return value - Math.floor(value);
}

function smoothNoise(x, z, seed) {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const tx = x - x0;
  const tz = z - z0;
  const fx = tx * tx * (3 - 2 * tx);
  const fz = tz * tz * (3 - 2 * tz);
  return lerp(
    lerp(seededNoise(x0, z0, seed), seededNoise(x0 + 1, z0, seed), fx),
    lerp(seededNoise(x0, z0 + 1, seed), seededNoise(x0 + 1, z0 + 1, seed), fx),
    fz,
  );
}

function fractalNoise(x, z, seed) {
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

function ridgeNoise(x, z, seed) {
  return 1 - Math.abs(fractalNoise(x, z, seed) * 2 - 1);
}

function smoothstep(edge0, edge1, value) {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function elevationAt(x, z) {
  const nx = x / terrainConfig.widthMeters;
  const nz = z / terrainConfig.depthMeters;
  const broad = fractalNoise(nx * 3.1 + 8, nz * 3.1 - 3, terrainConfig.seed);
  const ridge = Math.pow(ridgeNoise(nx * 7.2 + 2, nz * 7.2 - 5, terrainConfig.seed + 17), 2.1);
  const mesa = Math.pow(smoothstep(0.48, 0.72, broad), 1.45);
  const canyonPath = nx * 5.2 + Math.sin(nz * 8.2) * 0.5 + Math.sin(nz * 18) * 0.12;
  const canyon = Math.exp(-canyonPath * canyonPath) * 0.5;
  const occluder = Math.exp(-Math.pow(nx * 7 + 0.55, 2) - Math.pow(nz * 7 + 1.65, 2)) * 0.36;
  const terraces = Math.floor((broad * 0.65 + ridge * 0.35) * 11) / 11;
  const height01 = clamp(broad * 0.22 + ridge * 0.24 + mesa * 0.45 + terraces * 0.1 + occluder - canyon, 0, 1);
  return terrainConfig.minElevation + height01 * (terrainConfig.maxElevation - terrainConfig.minElevation);
}

function colorFor(elevation, slope) {
  const t = clamp((elevation - terrainConfig.minElevation) / (terrainConfig.maxElevation - terrainConfig.minElevation), 0, 1);
  const valley = [0.46, 0.34, 0.22, 1];
  const cliff = [0.2, 0.16, 0.13, 1];
  const highlight = [0.72, 0.59, 0.38, 1];
  const mix = (a, b, m) => a.map((value, index) => lerp(value, b[index], m));
  return mix(mix(valley, cliff, slope * 0.85), highlight, Math.max(0, t - 0.55) * 0.35);
}

function pad4(buffer) {
  const padding = (4 - (buffer.length % 4)) % 4;
  return padding ? Buffer.concat([buffer, Buffer.alloc(padding)]) : buffer;
}

function padJson(buffer) {
  const padding = (4 - (buffer.length % 4)) % 4;
  return padding ? Buffer.concat([buffer, Buffer.alloc(padding, 0x20)]) : buffer;
}

function createGlb() {
  const size = terrainConfig.segments + 1;
  const positions = [];
  const normals = [];
  const colors = [];
  const indices = [];
  const heights = new Float32Array(size * size);
  const halfW = terrainConfig.widthMeters / 2;
  const halfD = terrainConfig.depthMeters / 2;
  const cellX = terrainConfig.widthMeters / terrainConfig.segments;
  const cellZ = terrainConfig.depthMeters / terrainConfig.segments;

  for (let z = 0; z < size; z += 1) {
    for (let x = 0; x < size; x += 1) {
      const east = (x / (size - 1)) * terrainConfig.widthMeters - halfW;
      const north = (z / (size - 1)) * terrainConfig.depthMeters - halfD;
      heights[z * size + x] = elevationAt(east, north);
    }
  }

  for (let z = 0; z < size; z += 1) {
    for (let x = 0; x < size; x += 1) {
      const east = (x / (size - 1)) * terrainConfig.widthMeters - halfW;
      const north = (z / (size - 1)) * terrainConfig.depthMeters - halfD;
      const up = heights[z * size + x];
      const left = heights[z * size + Math.max(0, x - 1)];
      const right = heights[z * size + Math.min(size - 1, x + 1)];
      const down = heights[Math.max(0, z - 1) * size + x];
      const upNeighbor = heights[Math.min(size - 1, z + 1) * size + x];
      const slope = clamp(Math.hypot(right - left, upNeighbor - down) / 90, 0, 1);
      positions.push(east, up, -north);
      const normalX = -(right - left) / (2 * cellX);
      const normalY = 1;
      const normalZ = (upNeighbor - down) / (2 * cellZ);
      const normalLength = Math.hypot(normalX, normalY, normalZ) || 1;
      normals.push(normalX / normalLength, normalY / normalLength, normalZ / normalLength);
      colors.push(...colorFor(up, slope));
    }
  }

  for (let z = 0; z < size - 1; z += 1) {
    for (let x = 0; x < size - 1; x += 1) {
      const a = z * size + x;
      const b = a + 1;
      const c = a + size;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const posBuffer = Buffer.from(new Float32Array(positions).buffer);
  const normalBuffer = Buffer.from(new Float32Array(normals).buffer);
  const colorBuffer = Buffer.from(new Float32Array(colors).buffer);
  const indexBuffer = Buffer.from(new Uint32Array(indices).buffer);
  const binary = pad4(Buffer.concat([posBuffer, normalBuffer, colorBuffer, indexBuffer]));
  const offsets = {
    positions: 0,
    normals: posBuffer.length,
    colors: posBuffer.length + normalBuffer.length,
    indices: posBuffer.length + normalBuffer.length + colorBuffer.length,
  };
  const gltf = {
    asset: { version: "2.0", generator: "harmattan-local-tiles" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [
      {
        primitives: [
          {
            attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 },
            indices: 3,
            material: 0,
          },
        ],
      },
    ],
    materials: [
      {
        doubleSided: true,
        pbrMetallicRoughness: {
          baseColorFactor: [1, 1, 1, 1],
          roughnessFactor: 0.96,
          metallicFactor: 0,
        },
      },
    ],
    buffers: [{ byteLength: binary.length }],
    bufferViews: [
      { buffer: 0, byteOffset: offsets.positions, byteLength: posBuffer.length, target: 34962 },
      { buffer: 0, byteOffset: offsets.normals, byteLength: normalBuffer.length, target: 34962 },
      { buffer: 0, byteOffset: offsets.colors, byteLength: colorBuffer.length, target: 34962 },
      { buffer: 0, byteOffset: offsets.indices, byteLength: indexBuffer.length, target: 34963 },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: positions.length / 3, type: "VEC3", min: [-halfW, terrainConfig.minElevation, -halfD], max: [halfW, terrainConfig.maxElevation, halfD] },
      { bufferView: 1, componentType: 5126, count: normals.length / 3, type: "VEC3" },
      { bufferView: 2, componentType: 5126, count: colors.length / 4, type: "VEC4" },
      { bufferView: 3, componentType: 5125, count: indices.length, type: "SCALAR" },
    ],
  };
  const json = padJson(Buffer.from(JSON.stringify(gltf)));
  const header = Buffer.alloc(12);
  const jsonHeader = Buffer.alloc(8);
  const binHeader = Buffer.alloc(8);
  const totalLength = 12 + 8 + json.length + 8 + binary.length;
  header.write("glTF", 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLength, 8);
  jsonHeader.writeUInt32LE(json.length, 0);
  jsonHeader.write("JSON", 4);
  binHeader.writeUInt32LE(binary.length, 0);
  binHeader.write("BIN\0", 4);
  return Buffer.concat([header, jsonHeader, json, binHeader, binary]);
}

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "terrain.glb"), createGlb());
writeFileSync(
  join(outDir, "tileset.json"),
  JSON.stringify(
    {
      asset: { version: "1.1" },
      geometricError: 250,
      root: {
        boundingVolume: {
          box: [0, 0, 1025, 1800, 0, 0, 0, 1800, 0, 0, 0, 420],
        },
        geometricError: 0,
        refine: "ADD",
        content: { uri: "terrain.glb" },
      },
    },
    null,
    2,
  ),
);

console.log("Generated local 3D Tiles terrain in public/tilesets/desert-local");
