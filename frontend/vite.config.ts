import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    proxy: {
      // Proxy API + auth requests to backend
      '/api': 'http://localhost:3000',
      '/auth': 'http://localhost:3000',
      '/ws': {
        target: 'ws://localhost:8080',
        ws: true,
      }
    }
  }
})