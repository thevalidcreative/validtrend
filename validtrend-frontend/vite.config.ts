import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const backend = "http://localhost:5000";

export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api": backend, "/feed.xml": backend } },
  test: { environment: "jsdom", globals: true },
});
