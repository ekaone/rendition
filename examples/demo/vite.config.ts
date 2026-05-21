import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@ekaone/rendition/react": resolve(__dirname, "../../dist/react/index.js"),
      "@ekaone/rendition/utils": resolve(__dirname, "../../dist/utils/index.js"),
      "@ekaone/rendition": resolve(__dirname, "../../dist/index.js"),
    },
  },
});
