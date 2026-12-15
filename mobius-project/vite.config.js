import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

const rootDir = fileURLToPath(new URL('..', import.meta.url));

function resolveProxyTarget(rawApiUrl) {
    if (rawApiUrl && /^https?:\/\//i.test(rawApiUrl.trim())) {
        try {
            return new URL(rawApiUrl.trim()).origin;
        } catch {
            // fallback ci-dessous
        }
    }
    return 'http://127.0.0.1:8000';
}

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, rootDir, '');
    const apiProxyTarget = resolveProxyTarget(env.VITE_API_URL);

    return {
        base: '/project/',
        envDir: rootDir,
        plugins: [react()],
        resolve: {
            alias: {
                '@': fileURLToPath(new URL('./src', import.meta.url)),
                '@shared': fileURLToPath(new URL('../shared', import.meta.url)),
            },
        },
        server: {
            port: 5175,
            strictPort: true,
            proxy: {
                '/api': {
                    target: apiProxyTarget,
                    changeOrigin: true,
                    secure: false,
                },
            },
        },
    };
});
