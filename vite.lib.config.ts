import { defineConfig } from 'vite';
import dts from 'vite-plugin-dts';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [
    dts({
      include: ['src/lib/**/*.ts', 'src/visualizer/**/*.ts'],
      entryRoot: fileURLToPath(new URL('src', import.meta.url)),
      tsconfigPath: './tsconfig.app.json',
    }),
  ],
  build: {
    lib: {
      entry: fileURLToPath(new URL('src/lib/GLSLAudioVisualizer.ts', import.meta.url)),
      name: 'GLSLAudioVisualizer',
      formats: ['es', 'cjs'],
      fileName: (format) =>
        format === 'es'
          ? 'glsl-audio-visualizer.es.js'
          : 'glsl-audio-visualizer.cjs',
    },
    rollupOptions: {
      external: (id) => id === 'three' || id.startsWith('three/'),
    },
  },
});
