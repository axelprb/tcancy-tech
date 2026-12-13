import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    tailwindcss(),
    sveltekit({
      // SPA: satu file fallback, routing dilakukan di browser
      adapter: adapter({ fallback: "200.html" }),
    }),
  ],
  server: {
    proxy: {
      // /api/jobs  ->  http://localhost:3000/jobs
      "/api": {
        target: "http://localhost:3000",
        rewrite: (path) => path.replace(/^\/api/, ""),
        // cookie refresh dari backend ber-Path=/auth; di browser path-nya jadi /api/auth
        cookiePathRewrite: { "/auth": "/api/auth" },
      },
    },
  },
});