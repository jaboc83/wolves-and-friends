import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const rootPath = (path: string) =>
  fileURLToPath(new URL(path, import.meta.url));
const commit = /^[a-f0-9]{40}$/.test(process.env.GITHUB_SHA ?? "")
  ? process.env.GITHUB_SHA
  : "";

export default defineConfig({
  root: rootPath("./static-site"),
  publicDir: rootPath("./public"),
  base: "./",
  plugins: [react()],
  css: { postcss: rootPath("./") },
  resolve: {
    alias: {
      "@": rootPath("./"),
      "next/image": rootPath("./static-site/image.tsx"),
      "next/link": rootPath("./static-site/link.tsx"),
    },
  },
  define: {
    __WOLVES_PAGES__: true,
    __WOLVES_PAGES_COMMIT__: JSON.stringify(commit),
  },
  build: { outDir: "../dist/pages", emptyOutDir: true },
});
