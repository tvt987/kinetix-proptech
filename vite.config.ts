import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:5080',
        changeOrigin: true,
      },
      '/health': {
        target: 'http://localhost:5080',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, '/');
          if (norm.includes('node_modules/three')) {
            return 'three';
          }
          if (norm.includes('node_modules/react') || norm.includes('node_modules/react-dom')) {
            return 'react';
          }
          if (
            norm.includes('/src/graphics/') ||
            norm.includes('/src/engines/skyTower3dEngine') ||
            norm.includes('/src/engines/saigonAtmosphereEngine') ||
            norm.includes('/src/components/SaigonSkyTower3DStage')
          ) {
            return 'graphics-aaa';
          }
          if (
            norm.includes('/src/components/ResidenceExplorer') ||
            norm.includes('/src/components/FloorplanStudio') ||
            norm.includes('/src/components/BalconySightlineLab') ||
            norm.includes('/src/components/MortgageSimulator') ||
            norm.includes('/src/components/SaigonYieldMapLab') ||
            norm.includes('/src/components/SolarDaylightLab') ||
            norm.includes('/src/components/ComparisonDrawer') ||
            norm.includes('/src/components/VipVaultDrawer') ||
            norm.includes('/src/components/ReservationDepositModal') ||
            norm.includes('/src/components/ViewingSchedulerModal') ||
            norm.includes('/src/components/PrintableDossier')
          ) {
            return 'workbench-deep';
          }
          if (norm.includes('/src/engines/')) {
            return 'engines';
          }
          if (norm.includes('/src/data/')) {
            return 'catalog';
          }
          return undefined;
        },
      },
    },
  },
});
