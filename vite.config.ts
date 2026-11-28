import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig({
  plugins: [
    // Copy source art into dist for root-relative asset URLs.
    {
      name: 'copy-source-assets',
      apply: 'build',
      closeBundle(error?: Error): void {
        if (error) return;
        const distDir = path.resolve(import.meta.dirname, 'dist');
        const rootAssets = path.resolve(import.meta.dirname, 'assets');
        const distRootAssets = path.resolve(distDir, 'assets');
        if (fs.existsSync(distDir) && fs.existsSync(rootAssets)) {
          fs.cpSync(rootAssets, distRootAssets, {recursive: true, force: true});
        }
      },
    },
  ],
  server: {
    // HMR is disabled in AI Studio via DISABLE_HMR env var.
    // Do not modify—file watching is disabled to prevent flickering during agent edits.
    hmr: process.env.DISABLE_HMR !== 'true',
    // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
    watch: process.env.DISABLE_HMR === 'true' ? null : {},
  },
});
