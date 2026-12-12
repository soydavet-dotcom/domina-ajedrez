import { describe, expect, it } from 'vitest';
import config from '../../vercel.json';
import { deploymentHeaders } from '../../scripts/deployment-headers';
import { ENGINE_DIRECTORY } from '../features/engine/assets.generated';

describe('contrato de despliegue estático', () => {
  it('instala con lockfile y compila Vite sin funciones', () => {
    expect(config.installCommand).toBe('npm ci --include=dev');
    expect(config.buildCommand).toBe('npm run build');
    expect(config.outputDirectory).toBe('dist');
    expect(config.framework).toBe('vite');
    expect('functions' in config).toBe(false);
  });
  it('aísla la página y sirve Full con MIME y caché inmutable', () => {
    expect(ENGINE_DIRECTORY).toMatch(/^19\.0\.2-[a-f0-9]{16}$/);
    const headers = deploymentHeaders(
      `/engine/${ENGINE_DIRECTORY}/stockfish-19.wasm`,
    );
    expect(headers['Cross-Origin-Opener-Policy']).toBe('same-origin');
    expect(headers['Cross-Origin-Embedder-Policy']).toBe('require-corp');
    expect(headers['Content-Type']).toBe('application/wasm');
    expect(headers['Cache-Control']).toBe(
      'public, max-age=31536000, immutable',
    );
    expect(
      deploymentHeaders(`/engine/${ENGINE_DIRECTORY}/stockfish-19.js`)[
        'Content-Type'
      ],
    ).toContain('javascript');
  });
  it('revalida HTML y manifiesto para no conservar una versión antigua', () => {
    for (const url of ['/', '/index.html', '/engine-manifest.json'])
      expect(deploymentHeaders(url)['Cache-Control']).toBe(
        'public, max-age=0, must-revalidate',
      );
  });
});
