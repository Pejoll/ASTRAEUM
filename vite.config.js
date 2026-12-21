import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base is required so Wallpaper Engine's local Chromium/CEF root loads all assets offline.
  base: './',
  server: {
    port: 5173,
    strictPort: false,
    open: false,
  },
  optimizeDeps: {
    esbuildOptions: {
      target: 'esnext',
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    assetsDir: 'assets',
    sourcemap: false,
    target: 'esnext',
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: {
          'three-vendor': ['three'],
          'astronomy-vendor': ['astronomy-engine'],
        },
      },
    },
  },
});
