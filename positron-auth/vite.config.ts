import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

const rootDir = fileURLToPath(new URL('..', import.meta.url))

function resolveProxyTarget(rawApiUrl?: string): string {
  if (rawApiUrl && /^https?:\/\//i.test(rawApiUrl.trim())) {
    try {
      return new URL(rawApiUrl.trim()).origin
    } catch {
      // fallback ci-dessous
    }
  }
  return 'http://127.0.0.1:8000'
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, rootDir, '')
  const apiProxyTarget = resolveProxyTarget(env.VITE_API_URL)

  return {
    base: '/auth/',
    envDir: rootDir,
    plugins: [vue(), vueDevTools()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        '@shared': fileURLToPath(new URL('../shared', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': {
          target: apiProxyTarget,
          changeOrigin: true,
          secure: false,
        },
      },
    },
  }
})
