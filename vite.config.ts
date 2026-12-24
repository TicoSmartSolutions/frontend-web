import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/** Port published by the Docker Compose service (see Dockerfile). */
const FRONTEND_PORT = 5173

// `host: true` makes the server reachable from outside the container.
export default defineConfig({
  plugins: [react()],
  server: { host: true, port: FRONTEND_PORT, strictPort: true },
  preview: { host: true, port: FRONTEND_PORT, strictPort: true },
})
