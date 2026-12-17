import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Relative base path is required so Forge Custom UI resolves bundled assets correctly.
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: false,
  },
});
