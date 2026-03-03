import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

/**
 * SDK library 打包配置。
 *
 * 用法：npm run build:sdk
 * 输出：dist-sdk/
 */
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist-sdk',
    lib: {
      entry: resolve(__dirname, 'src/sdk/index.ts'),
      name: 'Zedlo',
      formats: ['es', 'cjs'],
      fileName: (format) => `zedlo.${format === 'es' ? 'mjs' : 'cjs'}`,
    },
    rollupOptions: {
      // 这些依赖不打包进 SDK，作为 peerDependencies 由使用者提供
      external: [
        'react',
        'react-dom',
        'react/jsx-runtime',
        'three',
        '@react-three/fiber',
        '@react-three/drei',
        'zustand',
        'i18next',
        'react-i18next',
      ],
      output: {
        globals: {
          react: 'React',
          'react-dom': 'ReactDOM',
          three: 'THREE',
          '@react-three/fiber': 'ReactThreeFiber',
          '@react-three/drei': 'drei',
          zustand: 'zustand',
        },
      },
    },
    sourcemap: true,
    minify: false,
    copyPublicDir: false,
  },
});
