import { defineConfig } from "vite";
import { cpSync } from "node:fs";
export default defineConfig({
  base: "./",
  plugins: [
    {
      name: "residence-reference",
      closeBundle() {
        cpSync("site", "dist/site", { recursive: true });
      },
    },
  ],
  build: {
    chunkSizeWarningLimit: 2800,
    license: { fileName: "third-party-licenses.md" },
  },
});
