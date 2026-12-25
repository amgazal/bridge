import { publicConfig, headers } from './scripts/build-policy.ts';
import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from 'vite';
import { MAX_BODY_BYTES } from './src/types/analysisLimits.ts';
import react from '@vitejs/plugin-react';

const FUNCTION_PATH = '/api/analyze-offer-letter';
const FUNCTION_MODULE = '/netlify/functions/analyze-offer-letter.mts';

/**
 * Serves the Netlify function during `npm run dev` so the real Claude path can
 * be tested without the Netlify CLI.
 *
 * This runs inside Vite's Node process — the API key is read from `process.env`
 * on the server side and is never exposed to the browser or inlined into the
 * client bundle. The plugin is `apply: 'serve'`, so it does not exist in builds.
 */
function devFunctionsPlugin(): Plugin {
  return {
    name: 'bridge-dev-functions',
    apply: 'serve',
    configResolved(config) {
      if (config.server.host !== '127.0.0.1' || config.preview.host !== '127.0.0.1')
        throw Error('Bridge development and preview require 127.0.0.1.');
    },
    configureServer(server: ViteDevServer) {
      server.middlewares.use((req, res, next) => {
        if (!req.url || !req.url.startsWith(FUNCTION_PATH)) {
          next();
          return;
        }

        void (async () => {
          try {
            const chunks: Buffer[] = [];
            let size = 0;
            for await (const chunk of req) {
              size += chunk.length;
              if (size > MAX_BODY_BYTES) {
                res.statusCode = 413;
                res.end();
                return;
              }
              chunks.push(chunk as Buffer);
            }
            const abort = new AbortController();
            res.once('close', () => abort.abort());

            const headers = new Headers();
            for (const [key, value] of Object.entries(req.headers)) {
              if (typeof value === 'string') headers.set(key, value);
            }

            const request = new Request(`http://${req.headers.host}${req.url}`, {
              method: req.method ?? 'GET',
              headers,
              signal: abort.signal,
              body: chunks.length > 0 ? Buffer.concat(chunks) : undefined,
            });

            const mod = await server.ssrLoadModule(FUNCTION_MODULE);
            const handler = mod.default as (r: Request) => Promise<Response>;
            const response = await handler(request);

            res.statusCode = response.status;
            response.headers.forEach((value, key) => res.setHeader(key, value));
            res.end(Buffer.from(await response.arrayBuffer()));
          } catch {
            server.config.logger.error('[dev-functions] Analysis failed');
            res.statusCode = 500;
            res.setHeader('content-type', 'application/json');
            res.end(
              JSON.stringify({
                ok: false,
                code: 'upstream-error',
                message: 'The local dev function threw.',
              }),
            );
          }
        })();
      });
    },
  };
}

export default defineConfig(({ mode, command }) => {
  // Load .env into process.env for the dev function only. Nothing here is
  // passed to `define`, so no secret can reach the client bundle.
  const env = loadEnv(mode, process.cwd(), '');
  for (const key of ['ANTHROPIC_API_KEY', 'ANTHROPIC_MODEL']) {
    if (env[key] && process.env[key] === undefined) process.env[key] = env[key];
  }

  const { key, url } = publicConfig(mode, command === 'serve', process.env);
  return {
    envPrefix: [],
    server: { host: '127.0.0.1', cors: false },
    preview: { host: '127.0.0.1', cors: false },
    build: { outDir: mode === 'staging' ? 'dist-staging' : 'dist' },
    define: {
      'import.meta.env.BRIDGE_PUBLIC_KEY': JSON.stringify(key),
      'import.meta.env.BRIDGE_PUBLIC_URL': JSON.stringify(url),
    },
    plugins: [
      react(),
      devFunctionsPlugin(),
      {
        name: 'bridge-security-policy',
        apply: 'build',
        generateBundle() {
          this.emitFile({ type: 'asset', fileName: '_headers', source: headers(url) });
        },
      },
    ],
  };
});
