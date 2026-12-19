import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true,
    allowedHosts: true,
    proxy: {
      // The browser only ever talks to the Vite origin; /api is proxied to Express.
      "/api": {
        target: process.env.VITE_API_PROXY || "http://127.0.0.1:4000",
        changeOrigin: true,
      },
    },
  },
});
