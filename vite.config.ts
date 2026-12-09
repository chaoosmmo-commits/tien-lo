import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        code5: resolve(__dirname, 'code5.html'),
        upgrade3d: resolve(__dirname, 'upgrade3d.html'),
        longdai: resolve(__dirname, 'longdai.html'),
        pro2d3d: resolve(__dirname, 'pro2d3d.html'),
        tienlo: resolve(__dirname, 'tienlo.html'),
        bac5: resolve(__dirname, 'bac5.html'),
        khungda: resolve(__dirname, 'khungda.html'),
        khoixam: resolve(__dirname, 'khoixam.html'),
        skp: resolve(__dirname, 'skp.html'),
        pixelfxHero: resolve(__dirname, 'pixelfx-hero.html'),
        madao: resolve(__dirname, 'madao.html'),
        phamnhan: resolve(__dirname, 'phamnhan.html'),
        heroV1: resolve(__dirname, 'hero-v1.html'),
        beanfxHero: resolve(__dirname, 'beanfx-hero.html'),
        dioramaTanthu: resolve(__dirname, 'diorama-tanthu.html'),
        blenderHeroGame: resolve(__dirname, 'blender-hero-game.html'),
      },
    },
  },
});
