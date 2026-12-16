// @ts-check
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
    site: 'https://portfolio.nabilrn.space',
    base: '/',
    build: {
        assets: 'assets',
        inlineStylesheets: 'auto'
    },
    compressHTML: true,
    vite: {
        build: {
            cssMinify: true
        }
    }
});
