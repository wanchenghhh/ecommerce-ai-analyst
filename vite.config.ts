import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { configResponse, proxyChat, verifyCode } from './shared/proxy';

async function readNodeBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

function nodeToWebHeaders(req: IncomingMessage): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === 'string') headers.set(key, value);
    else if (Array.isArray(value)) headers.set(key, value.join(', '));
  }
  return headers;
}

async function sendWebResponse(res: ServerResponse, webRes: Response): Promise<void> {
  res.statusCode = webRes.status;
  webRes.headers.forEach((value, key) => {
    // Node 会自行管理连接，避免与 SSE 长连接冲突
    if (key.toLowerCase() === 'connection') return;
    res.setHeader(key, value);
  });
  res.flushHeaders?.();

  if (!webRes.body) {
    res.end();
    return;
  }
  const reader = webRes.body.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(Buffer.from(value));
      (res as ServerResponse & { flush?: () => void }).flush?.();
    }
  } catch (err) {
    console.error('[dev-proxy] stream error:', err);
  } finally {
    res.end();
  }
}

/**
 * 本地 `npm run dev` 时直接复用 Edge Function 逻辑，
 * 不依赖 vercel dev，也不需要让浏览器直连 Dify（避免 CORS 与 Key 暴露）。
 */
function localApiPlugin(env: Record<string, string>): Plugin {
  return {
    name: 'dify-local-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url || '';
        const isApi =
          url.startsWith('/api/chat') ||
          url.startsWith('/api/config') ||
          url.startsWith('/api/verify');
        if (!isApi) {
          next();
          return;
        }
        try {
          let webRes: Response;
          if (url.startsWith('/api/config')) {
            webRes = configResponse(env);
          } else {
            const body =
              req.method === 'GET' || req.method === 'HEAD' ? undefined : await readNodeBody(req);
            const webReq = new Request(`http://localhost${url}`, {
              method: req.method,
              headers: nodeToWebHeaders(req),
              body: body ? new Uint8Array(body) : undefined,
            });
            webRes = url.startsWith('/api/verify') ? await verifyCode(webReq, env) : await proxyChat(webReq, env);
          }
          await sendWebResponse(res, webRes);
        } catch (err) {
          console.error('[dev-proxy] error:', err);
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
          }
          res.end(JSON.stringify({ error: 'dev_proxy_error' }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const proxyEnv: Record<string, string> = {
    ...env,
    DIFY_API_BASE: env.DIFY_API_BASE || 'http://127.0.0.1/v1',
  };

  return {
    plugins: [react(), localApiPlugin(proxyEnv)],
    server: {
      port: 5173,
      host: '127.0.0.1',
      proxy: undefined,
    },
    build: {
      target: 'es2020',
      chunkSizeWarningLimit: 1200,
    },
  };
});
