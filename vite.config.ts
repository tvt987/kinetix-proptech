import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export const LAZY_PRELOAD_EXCLUDE_RE =
  /(project-docs|ProjectDocsDrawer|three-postprocessing|postBloomPipeline|three-|graphics-aaa|SaigonSkyTower3DStage|finance-workbench|pdf-dossier|workbench-deep|PrintableDossier|MortgageSimulator|SaigonYieldMapLab|ResidenceExplorer|FloorplanStudio|BalconySightlineLab|ComparisonDrawer|VipVaultDrawer|ReservationDepositModal)/i;

export function resolveLeanModulePreloadDeps(_filename: string, deps: string[]): string[] {
  return deps.filter((dep) => !LAZY_PRELOAD_EXCLUDE_RE.test(dep));
}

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
    chunkSizeWarningLimit: 650,
    modulePreload: {
      polyfill: true,
      resolveDependencies: resolveLeanModulePreloadDeps,
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, '/');
          if (norm.includes('preload-helper')) {
            return 'core';
          }
          if (
            norm.includes('node_modules/three/examples/jsm/postprocessing') ||
            norm.includes('node_modules/three/examples/jsm/shaders') ||
            norm.includes('/src/graphics/postBloomPipeline')
          ) {
            return 'three-postprocessing';
          }
          if (norm.includes('node_modules/three')) {
            return 'three';
          }
          if (
            norm.includes('node_modules/react') ||
            norm.includes('node_modules/react-dom') ||
            norm.includes('node_modules/scheduler')
          ) {
            return 'react';
          }
          if (
            norm.includes('/src/components/Icons') ||
            norm.includes('/src/data/') ||
            norm.includes('/src/engines/currencyEngine') ||
            norm.includes('/src/engines/residenceFilterCore') ||
            norm.includes('/src/engines/microclimateEngine') ||
            norm.includes('/src/engines/sightlineEngine') ||
            norm.includes('/src/engines/solarPathEngine') ||
            norm.includes('/src/engines/apiClient') ||
            norm.includes('/src/engines/shortlistStorageCore')
          ) {
            return 'core';
          }
          if (
            norm.includes('/src/graphics/') ||
            norm.includes('/src/engines/skyTower3dEngine') ||
            norm.includes('/src/engines/saigonAtmosphereEngine') ||
            norm.includes('/src/engines/helipadFlightDirector') ||
            norm.includes('/src/engines/guidedTourDirector') ||
            norm.includes('/src/engines/skyTowerAudioFoley') ||
            norm.includes('/src/engines/wave9Studio') ||
            norm.includes('/src/components/SaigonSkyTower3DStage')
          ) {
            return 'graphics-aaa';
          }
          if (
            norm.includes('/src/components/ProjectDocsDrawer') ||
            norm.includes('/docs/')
          ) {
            return 'project-docs';
          }
          if (norm.includes('/src/components/PrintableDossier')) {
            return 'pdf-dossier';
          }
          if (
            norm.includes('/src/components/MortgageSimulator') ||
            norm.includes('/src/components/SaigonYieldMapLab') ||
            norm.includes('/src/engines/mortgageEngine') ||
            norm.includes('/src/engines/residenceEngine') ||
            norm.includes('/src/engines/floorplanCadEngine') ||
            norm.includes('/src/engines/assetBenchmarkEngine') ||
            norm.includes('/src/engines/saigonDistrictEngine') ||
            norm.includes('/src/engines/leverageEngine')
          ) {
            return 'finance-workbench';
          }
          if (
            norm.includes('/src/components/ResidenceExplorer') ||
            norm.includes('/src/components/FloorplanStudio') ||
            norm.includes('/src/components/BalconySightlineLab') ||
            norm.includes('/src/components/SolarDaylightLab') ||
            norm.includes('/src/components/ComparisonDrawer') ||
            norm.includes('/src/components/VipVaultDrawer') ||
            norm.includes('/src/components/ReservationDepositModal') ||
            norm.includes('/src/components/ViewingSchedulerModal') ||
            norm.includes('/src/engines/vaultStorageEngine') ||
            norm.includes('/src/engines/vietQrEngine') ||
            norm.includes('/src/engines/vipPassEngine')
          ) {
            return 'workbench-deep';
          }
          return undefined;
        },
      },
    },
  },
});
