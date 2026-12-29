import { defineConfig } from "vite";

// Loopback only: the player must not be reachable from the network.
export default defineConfig({
  server: { host: "127.0.0.1" },
  preview: { host: "127.0.0.1" },
});
