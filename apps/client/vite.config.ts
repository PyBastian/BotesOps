import { defineConfig } from "vite";

const port = Number(process.env.VITE_PORT) || 5173;

export default defineConfig({
  server: {
    host: "0.0.0.0",
    port,
    proxy: { "/api": "http://127.0.0.1:2567" },
  },
  preview: { host: "0.0.0.0" },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          colyseus: ["@colyseus/sdk"],
          three: ["three"],
        },
      },
    },
  },
});
