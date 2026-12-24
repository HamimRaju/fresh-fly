import { defineConfig } from "vitest/config";
import path from "node:path";

/**
 * Minimal test baseline: pure utilities + server-rendered components.
 * Node environment only (no jsdom/testing-library) to avoid extra deps;
 * component tests use react-dom/server static markup assertions.
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
