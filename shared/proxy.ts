/**
 * Dify Service API 代理（Vercel Edge Function 与 Vite 本地开发服务器共用）
 *
 * 核心目标：浏览器永远拿不到 DIFY_API_KEY；同时把流式 SSE 原样透传给前端。
 */

export type EnvLike = Record<string, string | undefined>;

export interface PublicConfig {
  configured: boolean;
  requiresCode: boolean;
  appName: string;
  mode: 'live' | 'unconfigured';
  maxQueryLength: number;
}

const MAX_QUERY_LENGTH = 800;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export function getPublicConfig(env: EnvLike): PublicConfig {
  const configured = Boolean(env.DIFY_API_KEY && env.DIFY_API_BASE);
  return {
    configured,
    requiresCode: Boolean(env.DEMO_ACCESS_CODE),
    appName: env.APP_NAME || '电商 AI 智能分析师',
    mode: configured ? 'live' : 'unconfigured',
    maxQueryLength: MAX_QUERY_LENGTH,
  };
}

export function configResponse(env: EnvLike): Response {
  return json(getPublicConfig(env));
}

/** 体验码校验：在弹窗提交时立即反馈，避免填错后要等到提问失败才发现 */
export async function verifyCode(req: Request, env: EnvLike): Promise<Response> {
  if (req.method !== 'POST') {
    return json({ ok: false, error: 'method_not_allowed' }, 405);
  }
  const expected = env.DEMO_ACCESS_CODE;
  if (!expected) {
    return json({ ok: true });
  }
  let code = '';
  try {
    const body = (await req.json()) as { code?: unknown };
    code = typeof body.code === 'string' ? body.code.trim() : '';
  } catch {
    return json({ ok: false, error: 'invalid_json' }, 400);
  }
  if (code && code === expected) {
    return json({ ok: true });
  }
  return json({ ok: false, error: 'invalid_code' }, 401);
}

/** 根据来源 IP 生成稳定的匿名 user 标识，供 Dify 隔离会话 */
function anonymousUser(req: Request): string {
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    req.headers.get('cf-connecting-ip') ||
    'anonymous';
  let hash = 0;
  for (let i = 0; i < ip.length; i++) {
    hash = (hash * 31 + ip.charCodeAt(i)) >>> 0;
  }
  return `web-${hash.toString(36)}`;
}

export async function proxyChat(req: Request, env: EnvLike): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }
  if (req.method !== 'POST') {
    return json({ error: 'method_not_allowed' }, 405);
  }

  if (!env.DIFY_API_KEY || !env.DIFY_API_BASE) {
    return json({ error: 'server_not_configured' }, 503);
  }

  // 可选体验码：设置 DEMO_ACCESS_CODE 后，公开演示链接需要输入体验码
  const accessCode = env.DEMO_ACCESS_CODE;
  if (accessCode) {
    const provided = req.headers.get('x-access-code') || '';
    if (provided !== accessCode) {
      return json({ error: 'access_code_required' }, 401);
    }
  }

  let payload: { query?: unknown; conversation_id?: unknown };
  try {
    payload = await req.json();
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }

  const query = typeof payload.query === 'string' ? payload.query.trim() : '';
  if (!query) {
    return json({ error: 'empty_query' }, 400);
  }
  if (query.length > MAX_QUERY_LENGTH) {
    return json({ error: 'query_too_long', max: MAX_QUERY_LENGTH }, 413);
  }
  const conversationId =
    typeof payload.conversation_id === 'string' && /^[a-zA-Z0-9-]{8,64}$/.test(payload.conversation_id)
      ? payload.conversation_id
      : '';

  const base = env.DIFY_API_BASE.replace(/\/+$/, '');

  let upstream: Response;
  try {
    upstream = await fetch(`${base}/chat-messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.DIFY_API_KEY}`,
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify({
        query,
        inputs: {},
        response_mode: 'streaming',
        conversation_id: conversationId,
        user: anonymousUser(req),
        files: [],
      }),
    });
  } catch (err) {
    console.error('[proxy] upstream fetch failed:', err);
    return json({ error: 'upstream_unreachable' }, 502);
  }

  if (!upstream.ok || !upstream.body) {
    const text = await upstream.text().catch(() => '');
    console.error(`[proxy] Dify error ${upstream.status}: ${text.slice(0, 500)}`);
    let message = '';
    try {
      message = (JSON.parse(text) as { message?: string }).message || '';
    } catch {
      /* ignore */
    }
    return json(
      {
        error: 'upstream_error',
        status: upstream.status,
        message: message.slice(0, 300) || 'Dify 工作流调用失败，请检查后端服务与 API Key',
      },
      502,
    );
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
