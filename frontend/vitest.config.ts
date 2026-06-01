import { defineConfig } from "vitest/config";

// Standalone test config (does not load the Figma/Tailwind app plugins).
// The service + mock layer is plain TS, so a node environment is enough.
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
