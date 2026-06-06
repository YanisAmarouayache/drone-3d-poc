import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { join, resolve } from "node:path";
import ts from "typescript";

const outDir = join(process.cwd(), "public", "tilesets", "desert-local");
const tempDir = join(process.cwd(), ".tmp");
const terrainCorePath = resolve(process.cwd(), "src", "features", "terrain", "model", "terrainCore.ts");
const terrainCoreModulePath = join(tempDir, "terrainCore.generated.mjs");

function loadTerrainCore() {
  mkdirSync(tempDir, { recursive: true });
  const source = readFileSync(terrainCorePath, "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ES2022,
      target: ts.ScriptTarget.ES2021,
      sourceMap: false,
      removeComments: true,
    },
  });
  writeFileSync(terrainCoreModulePath, compiled.outputText);
  return import(pathToFileURL(terrainCoreModulePath).href + `?t=${Date.now()}`);
}

const { clamp, getProceduralElevation, lerp, terrainConfig } = await loadTerrainCore();

function colorFor(elevation, slope) {
  const t = clamp((elevation - terrainConfig.minElevation) / (terrainConfig.maxElevation - terrainConfig.minElevation), 0, 1);
  const valley = [0.46, 0.34, 0.22, 1];
  const cliff = [0.2, 0.16, 0.13, 1];
  const highlight = [0.72, 0.59, 0.38, 1];
  const mix = (a, b, amount) => a.map((value, index) => lerp(value, b[index], amount));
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
  const segments = terrainConfig.tileSegments;
  const size = segments + 1;
  const positions = [];
  const normals = [];
  const colors = [];
  const indices = [];
  const heights = new Float32Array(size * size);
  const halfW = terrainConfig.widthMeters / 2;
  const halfD = terrainConfig.depthMeters / 2;
  const cellX = terrainConfig.widthMeters / segments;
  const cellZ = terrainConfig.depthMeters / segments;

  for (let z = 0; z < size; z += 1) {
    for (let x = 0; x < size; x += 1) {
      const east = (x / (size - 1)) * terrainConfig.widthMeters - halfW;
      const north = (z / (size - 1)) * terrainConfig.depthMeters - halfD;
      heights[z * size + x] = getProceduralElevation(east, north);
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
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, indices: 3, material: 0 }] }],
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
          box: [0, 0, 1025, terrainConfig.widthMeters / 2, 0, 0, 0, terrainConfig.depthMeters / 2, 0, 0, 0, (terrainConfig.maxElevation - terrainConfig.minElevation) / 2 + 85],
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

console.log("Generated local 3D Tiles terrain from shared terrainCore.ts");
