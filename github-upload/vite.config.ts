import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { deploymentHeaders } from './scripts/deployment-headers.ts';
import type { Connect } from 'vite';

const headers = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

const applyHeaders: Connect.NextHandleFunction = (request, response, next) => {
  const pathname = new URL(request.url ?? '/', 'http://localhost').pathname;
  for (const [key, value] of Object.entries(deploymentHeaders(pathname)))
    response.setHeader(key, value);
  next();
};

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'production-module-audit',
      apply: 'build',
      generateBundle() {
        const modules = [...this.getModuleIds()];
        const forbidden = modules.filter((id) =>
          /[\\/]src[\\/]tests[\\/]|[\\/]node_modules[\\/](?:@playwright|playwright|vitest|@vitest|@axe-core|axe-core)[\\/]/.test(
            id,
          ),
        );
        if (forbidden.length)
          this.error('El bundle incluye herramientas o módulos de prueba.');
        this.emitFile({
          type: 'asset',
          fileName: 'build-audit.json',
          source: JSON.stringify({
            testModulesIncluded: false,
            moduleCount: modules.length,
          }),
        });
      },
    },
    {
      name: 'deployment-headers-rehearsal',
      configureServer(server) {
        server.middlewares.use(applyHeaders);
      },
      configurePreviewServer(server) {
        server.middlewares.use(applyHeaders);
      },
    },
  ],
  server: { headers, port: 5173, strictPort: true },
  preview: { headers, port: 4173, strictPort: true },
  test: { include: ['src/tests/**/*.test.ts'], environment: 'node' },
});
