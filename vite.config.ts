import { readFileSync } from 'node:fs';
import { loadEnv, type Plugin, type ViteDevServer } from 'vite';
import { defineConfig } from 'vitest/config';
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
    configureServer(server: ViteDevServer) {
      server.middlewares.use((req, res, next) => {
        if (!req.url || !req.url.startsWith(FUNCTION_PATH)) {
          next();
          return;
        }

        void (async () => {
          try {
            const chunks: Buffer[] = [];
            for await (const chunk of req) chunks.push(chunk as Buffer);

            const headers = new Headers();
            for (const [key, value] of Object.entries(req.headers)) {
              if (typeof value === 'string') headers.set(key, value);
            }

            const request = new Request(`http://localhost${req.url}`, {
              method: req.method ?? 'GET',
              headers,
              body: chunks.length > 0 ? Buffer.concat(chunks) : undefined,
            });

            const mod = await server.ssrLoadModule(FUNCTION_MODULE);
            const handler = mod.default as (r: Request) => Promise<Response>;
            const response = await handler(request);

            res.statusCode = response.status;
            response.headers.forEach((value, key) => res.setHeader(key, value));
            res.end(Buffer.from(await response.arrayBuffer()));
          } catch (error) {
            server.config.logger.error(`[dev-functions] ${String(error)}`);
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

/** The live site's security policy, so a preview behaves like production. */
function livePolicy(): string {
  const config = readFileSync(new URL('./netlify.toml', import.meta.url), 'utf8');
  return /Content-Security-Policy = "(.+)"/.exec(config)?.[1] ?? '';
}

export default defineConfig(({ mode }) => {
  // Load .env into process.env for the dev function only. Nothing here is
  // passed to `define`, so no secret can reach the client bundle.
  const env = loadEnv(mode, process.cwd(), '');
  for (const key of ['ANTHROPIC_API_KEY', 'ANTHROPIC_MODEL']) {
    if (env[key] && !process.env[key]) process.env[key] = env[key];
  }

  return {
    plugins: [react(), devFunctionsPlugin()],
    preview: { headers: { 'Content-Security-Policy': livePolicy() } },
    test: { include: ['tests/**/*.test.ts'] },
  };
});
