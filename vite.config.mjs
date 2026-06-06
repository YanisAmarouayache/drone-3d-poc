import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { copyFileSync, cpSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = dirname(fileURLToPath(import.meta.url));
const githubPagesBase = "/drone-3d-poc/";
const base = process.env.GITHUB_PAGES === "true" ? githubPagesBase : "/";

function cesiumStaticAssets() {
  return {
    name: "copy-cesium-static-assets",
    buildStart() {
      const cesiumBuild = join(rootDir, "node_modules", "cesium", "Build", "Cesium");
      const publicCesium = join(rootDir, "public", "cesium");
      if (!existsSync(cesiumBuild)) return;
      mkdirSync(publicCesium, { recursive: true });
      for (const folder of ["Assets", "ThirdParty", "Widgets", "Workers"]) {
        cpSync(join(cesiumBuild, folder), join(publicCesium, folder), { recursive: true });
      }
      copyFileSync(join(cesiumBuild, "Cesium.js"), join(publicCesium, "Cesium.js"));
    },
  };
}

export default defineConfig({
  base,
  define: {
    CESIUM_BASE_URL: JSON.stringify(`${base}cesium`),
  },
  plugins: [react(), cesiumStaticAssets()],
});
