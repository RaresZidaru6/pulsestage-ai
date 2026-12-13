import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Portul backend-ului se poate schimba (ex. testele e2e folosesc 8101); implicit 8001.
const apiPort = process.env.PULSESTAGE_API_PORT ?? '8001'

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: { main: 'index.html', admin: 'admin.html', staff: 'staff.html', present: 'present.html' }
    }
  },
  server: {
    proxy: {
      '/api': `http://127.0.0.1:${apiPort}`
    }
  }
})
