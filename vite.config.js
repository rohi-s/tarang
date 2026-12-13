import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

// The service worker (public/sw.js) precaches every JS/CSS file the app can load, so the installed
// app opens offline after one online visit. The list replaces `const BUILD_ASSETS = [];` in the built
// sw.js; a new list means a new sw.js, which makes browsers install the update.
// (Adapted from Violin Sheet's vite.config.js.)
function swPrecache() {
  let outDir = "";
  return {
    name: "tarang-sw-precache",
    apply: "build",
    configResolved(c) { outDir = resolve(c.root, c.build.outDir); },
    writeBundle(_, bundle) {
      const sw = resolve(outDir, "sw.js");
      if (!existsSync(sw)) return;
      const list = Object.keys(bundle).filter((f) => /\.(js|css|woff2?|svg|png|webp)$/.test(f)).sort();
      const src = readFileSync(sw, "utf8");
      const out = src.replace(/^const BUILD_ASSETS = \[\];.*$/m, `const BUILD_ASSETS = ${JSON.stringify(list)};`);
      if (out === src) this.warn("public/sw.js has no `const BUILD_ASSETS = [];` line: nothing precached");
      else writeFileSync(sw, out);
    },
  };
}

export default defineConfig({
  // relative paths: the same build works at / (dev, home hub) and /tarang/ (GitHub Pages)
  base: "./",
  plugins: [react(), swPrecache()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return "react";
          if (/[\\/]node_modules[\\/]chess\.js[\\/]/.test(id)) return "chess";
          return undefined;
        },
      },
    },
  },
  server: { port: 5180, strictPort: true },
  preview: { port: 5181, strictPort: true },
});
