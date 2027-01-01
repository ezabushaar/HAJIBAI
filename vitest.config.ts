import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// "@/..." is the dashboard's own import root, so tests can load server helpers too.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./apps/dashboard", import.meta.url)),
      // Next's guard against loading server code in the browser; tests run on the server.
      "server-only": fileURLToPath(new URL("./test/server-only.ts", import.meta.url)),
    },
  },
});
