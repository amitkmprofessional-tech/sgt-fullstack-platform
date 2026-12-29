import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  build: {
    rolldownOptions: {
      input: ['index.html', 'photo-gift-guide/index.html', 'tattoo-design-guide/index.html'],
    },
  },
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [
    react(),
    {
      name: 'validate-production-api',
      apply: 'build',
      config(_, { mode }) {
        const base = loadEnv(mode, process.cwd()).VITE_API_BASE_URL || '/api'
        if (base === '/api' || base === '/api/') return
        const url = URL.parse(base)
        if (!url || url.protocol !== 'https:' || url.username || url.password ||
            url.search || url.hash || /(^|\.)localhost\.?$|^127\.|^0\.|^\[::1?\]$/i.test(url.hostname)) {
          throw Error('Use /api or a public HTTPS API URL for production')
        }
      },
    },
  ],
})
