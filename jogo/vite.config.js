import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
    base: '/app/',
    build: { outDir: mode === 'vercel' ? '../dist/app' : '../lia-preview/app', emptyOutDir: true },
    server: { proxy: { '/movimento': 'http://127.0.0.1:3000' } }
}));
