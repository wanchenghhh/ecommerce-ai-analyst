import type { Source } from './types';

export class ChatError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'ChatError';
    this.code = code;
  }
}

export interface DifyHandlers {
  onChunk: (text: string) => void;
  onReplace: (text: string) => void;
  onNodeStarted: (id: string, title: string, nodeType: string) => void;
  onNodeFinished: (id: string, status: string) => void;
  onEnd: (info: { conversationId?: string; sources?: Source[] }) => void;
}

const ERROR_TEXT: Record<string, string> = {
  access_code_required: '体验码不正确或已失效，请重新输入。',
  server_not_configured:
    '当前站点还没有连接 Dify 服务。你可以先体验演示模式，或按 README 配置 DIFY_API_BASE / DIFY_API_KEY 后重试。',
  upstream_unreachable:
    '无法连接 Dify 服务。本地部署请确认 Dify 已启动；如果部署在 Vercel，请检查公网隧道与 DIFY_API_BASE 是否有效。',
  empty_query: '问题不能为空。',
  query_too_long: '问题太长了，请精简后再试。',
};

type DifyEvent = {
  event?: string;
  answer?: string;
  conversation_id?: string;
  message_id?: string;
  message?: string;
  code?: string;
  status?: string;
  data?: Record<string, unknown>;
  metadata?: {
    retriever_resources?: Array<{
      position?: number;
      dataset_name?: string;
      document_name?: string;
      segment_id?: string;
      content?: string;
      score?: number;
    }>;
  };
};

function parseSources(event: DifyEvent): Source[] {
  const resources = event.metadata?.retriever_resources;
  if (!Array.isArray(resources)) return [];
  return resources.map((item, index) => ({
    id: item.segment_id || `source-${index}`,
    title: item.document_name || item.dataset_name || `知识片段 ${index + 1}`,
    dataset: item.dataset_name || '知识库',
    content: (item.content || '').trim(),
    score: typeof item.score === 'number' ? item.score : undefined,
  }));
}

export interface StreamChatParams {
  query: string;
  conversationId?: string;
  accessCode?: string;
  signal?: AbortSignal;
  handlers: DifyHandlers;
}

/**
 * 调用同源 /api/chat（Vercel Edge Function 或本地 Vite 中间件），解析 Dify SSE 流。
 */
export async function streamChat(params: StreamChatParams): Promise<void> {
  const { query, conversationId, accessCode, signal, handlers } = params;

  let response: Response;
  try {
    response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(accessCode ? { 'x-access-code': accessCode } : {}),
      },
      body: JSON.stringify({ query, conversation_id: conversationId || '' }),
      signal,
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ChatError('network_error', '网络异常，无法连接分析服务，请检查网络后重试。');
  }

  if (!response.ok) {
    let data: { error?: string; message?: string; status?: number } = {};
    try {
      data = await response.json();
    } catch {
      /* ignore */
    }
    const code = data.error || `http_${response.status}`;
    const friendly =
      ERROR_TEXT[code] ||
      (data.message ? `分析服务返回错误：${data.message}` : `分析服务暂时不可用（${response.status}）`);
    throw new ChatError(code, friendly);
  }

  const contentType = response.headers.get('content-type') || '';

  // 兜底：非流式响应
  if (!contentType.includes('text/event-stream')) {
    const data = (await response.json()) as DifyEvent;
    if (data.answer) handlers.onChunk(data.answer);
    handlers.onEnd({ conversationId: data.conversation_id, sources: parseSources(data) });
    return;
  }

  if (!response.body) {
    throw new ChatError('empty_stream', '分析服务返回了空响应。');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let ended = false;
  let latestConversationId: string | undefined;
  let latestSources: Source[] = [];

  const handleEvent = (raw: string): void => {
    const dataLines = raw
      .split('\n')
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trimStart());
    const payload = dataLines.join('\n').trim();
    if (!payload || payload === '[DONE]' || payload === 'ping') return;

    let event: DifyEvent;
    try {
      event = JSON.parse(payload) as DifyEvent;
    } catch {
      return;
    }

    switch (event.event) {
      case 'message':
      case 'agent_message':
        if (event.conversation_id) latestConversationId = event.conversation_id;
        if (typeof event.answer === 'string' && event.answer) handlers.onChunk(event.answer);
        break;
      case 'message_replace':
        if (typeof event.answer === 'string') handlers.onReplace(event.answer);
        break;
      case 'node_started': {
        const data = event.data || {};
        const id = String(data.node_id || data.id || '');
        if (id) {
          handlers.onNodeStarted(id, String(data.title || '处理中'), String(data.node_type || ''));
        }
        break;
      }
      case 'node_finished': {
        const data = event.data || {};
        const id = String(data.node_id || data.id || '');
        if (id) {
          handlers.onNodeFinished(id, String(data.status || 'succeeded'));
        }
        break;
      }
      case 'message_end':
        if (event.conversation_id) latestConversationId = event.conversation_id;
        latestSources = parseSources(event);
        ended = true;
        handlers.onEnd({ conversationId: latestConversationId, sources: latestSources });
        break;
      case 'workflow_finished': {
        const data = event.data || {};
        if (data.status === 'failed') {
          const err = String(data.error || '工作流执行失败');
          throw new ChatError('workflow_failed', `工作流执行失败：${err}`);
        }
        break;
      }
      case 'error':
        throw new ChatError(
          event.code || 'dify_error',
          `分析服务返回错误：${event.message || '未知错误'}`,
        );
      default:
        break;
    }
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
      let boundary = buffer.indexOf('\n\n');
      while (boundary !== -1) {
        const chunk = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        if (chunk.trim()) handleEvent(chunk);
        boundary = buffer.indexOf('\n\n');
      }
    }
    buffer += decoder.decode();
    if (buffer.trim()) handleEvent(buffer);
  } finally {
    reader.releaseLock();
  }

  if (!ended) {
    handlers.onEnd({ conversationId: latestConversationId, sources: latestSources });
  }
}
