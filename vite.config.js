import { defineConfig } from "vitest/config";
import { sveltekit } from "@sveltejs/kit/vite";

const host = process.env.TAURI_DEV_HOST;

export default defineConfig(async () => ({
  plugins: [sveltekit()],

  // Vitest alatt a Svelte böngésző-buildjét oldjuk fel, hogy a komponensek
  // jsdom-ban mountolhatók legyenek (a pure-core teszteknek is jó).
  resolve: process.env.VITEST ? { conditions: ["browser"] } : undefined,

  test: {
    // jsdom a komponensteszthez; a pure-logika teszteket nem érdekli a környezet.
    environment: "jsdom",
    setupFiles: ["./vitest-setup.ts"],
  },

  // Tauri-fejlesztéshez szabott Vite-opciók:
  // 1. a Rust-hibákat ne takarja el a képernyőtörlés
  clearScreen: false,
  // 2. a Tauri fix portot vár — foglalt portnál bukjon, ne váltson
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      // 3. az src-tauri változásait a cargo figyeli, ne a Vite
      ignored: ["**/src-tauri/**"],
    },
  },
}));
