import './prepare-engine.mjs';
import { createServer } from 'vite';

// Run Vite inside Playwright's own process. Its teardown closes the server
// through the API, without Windows taskkill or nested npm/cmd processes.
export default async function setup() {
  const server = await createServer({
    mode: 'development',
    server: {
      host: '127.0.0.1',
      port: Number(process.env.PLAYWRIGHT_PORT || 4174),
      strictPort: true,
    },
  });
  await server.listen();
  return async () => {
    await server.close();
  };
}
