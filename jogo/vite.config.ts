import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => ({
    base: '/app/',
    plugins: [tailwindcss()],
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src'),
        },
        dedupe: ['react', 'react-dom'],
    },
    build: {
        outDir: mode === 'vercel' ? '../dist/app' : '../lia-preview/app',
        emptyOutDir: true,
    },
    server: {
        proxy: {
            '/movimento': 'http://127.0.0.1:3000',
        },
    },
}));
