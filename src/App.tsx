import { useEffect, useMemo, useRef, useState } from 'react';
import { Github, Menu, ShieldCheck, Sparkles } from 'lucide-react';
import Sidebar from './components/Sidebar';
import EmptyState from './components/EmptyState';
import MessageBubble from './components/MessageBubble';
import Composer from './components/Composer';
import AccessDialog from './components/AccessDialog';
import { streamChat, ChatError, type DifyHandlers } from './lib/dify';
import { runDemo } from './lib/demo';
import {
  loadAccessCode,
  loadConversations,
  saveAccessCode,
  saveConversations,
} from './lib/storage';
import type { ChatMessage, Conversation, PublicConfig } from './lib/types';
import { REPO_URL } from './lib/links';

const FALLBACK_CONFIG: PublicConfig = {
  configured: false,
  requiresCode: false,
  appName: '电商 AI 智能分析师',
  mode: 'unconfigured',
  maxQueryLength: 800,
};

function makeId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function titleFromQuery(query: string): string {
  const clean = query.replace(/\s+/g, ' ').trim();
  return clean.length > 24 ? `${clean.slice(0, 24)}…` : clean || '新对话';
}

export default function App() {
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [configReady, setConfigReady] = useState(false);
  const [initialConversations] = useState<Conversation[]>(() => loadConversations());
  const [conversations, setConversations] = useState<Conversation[]>(initialConversations);
  const [activeId, setActiveId] = useState<string | null>(
    () => initialConversations[0]?.id ?? null,
  );
  const [demoMode, setDemoMode] = useState(false);
  const [accessCode, setAccessCode] = useState(() => loadAccessCode());
  const [gateOpen, setGateOpen] = useState(false);
  const [gateError, setGateError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [streamingConvId, setStreamingConvId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const autoScrollRef = useRef(true);

  useEffect(() => {
    let alive = true;
    fetch('/api/config', { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error('config failed');
        return res.json() as Promise<PublicConfig>;
      })
      .then((cfg) => {
        if (!alive) return;
        setConfig(cfg);
        setConfigReady(true);
        if (!cfg.configured) setDemoMode(true);
        else if (cfg.requiresCode && !loadAccessCode()) setGateOpen(true);
      })
      .catch(() => {
        if (!alive) return;
        setConfigReady(true);
        setDemoMode(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  const effectiveConfig = config || FALLBACK_CONFIG;
  const liveAvailable =
    Boolean(effectiveConfig.configured) &&
    (!effectiveConfig.requiresCode || Boolean(accessCode));
  const isDemo = demoMode || !liveAvailable;
  const mode: 'live' | 'demo' = isDemo ? 'demo' : 'live';

  const activeConv = useMemo(
    () => conversations.find((conv) => conv.id === activeId) || null,
    [conversations, activeId],
  );
  const activeStreaming = Boolean(activeConv?.messages.some((msg) => msg.status === 'streaming'));

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (!activeConv || activeConv.messages.length === 0) {
      el.scrollTop = 0;
      return;
    }
    if (autoScrollRef.current) el.scrollTop = el.scrollHeight;
  }, [activeConv]);

  const handleScroll = (): void => {
    const el = scrollRef.current;
    if (!el) return;
    autoScrollRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 140;
  };

  const patchMessage = (
    convId: string,
    msgId: string,
    updater: (message: ChatMessage) => ChatMessage,
  ): void => {
    setConversations((prev) =>
      prev.map((conv) =>
        conv.id !== convId
          ? conv
          : {
              ...conv,
              updatedAt: Date.now(),
              messages: conv.messages.map((msg) => (msg.id === msgId ? updater(msg) : msg)),
            },
      ),
    );
  };

  const patchConversation = (convId: string, updater: (conv: Conversation) => Conversation): void => {
    setConversations((prev) => prev.map((conv) => (conv.id === convId ? updater(conv) : conv)));
  };

  const send = async (rawQuery: string, options?: { silentUser?: boolean }): Promise<void> => {
    const query = rawQuery.trim();
    if (!query || query.length > effectiveConfig.maxQueryLength) return;

    // 同一时间只保留一路生成
    abortRef.current?.abort();

    const now = Date.now();
    const existing = conversations.find((conv) => conv.id === activeId) || null;
    const targetConvId = existing?.id ?? makeId();
    const difyConversationId = existing?.difyConversationId;

    const userMsg: ChatMessage = {
      id: makeId(),
      role: 'user',
      content: query,
      createdAt: now,
      status: 'done',
      mode,
    };
    const assistantId = makeId();
    const assistantMsg: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      createdAt: now + 1,
      status: 'streaming',
      mode,
      steps: [],
    };

    if (!existing) {
      const newConv: Conversation = {
        id: targetConvId,
        title: titleFromQuery(query),
        createdAt: now,
        updatedAt: now,
        messages: [userMsg, assistantMsg],
      };
      setConversations((prev) => [newConv, ...prev]);
      setActiveId(targetConvId);
    } else {
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === targetConvId
            ? {
                ...conv,
                updatedAt: now,
                messages: options?.silentUser
                  ? [...conv.messages, assistantMsg]
                  : [...conv.messages, userMsg, assistantMsg],
              }
            : conv,
        ),
      );
    }

    autoScrollRef.current = true;
    const controller = new AbortController();
    abortRef.current = controller;
    setStreamingConvId(targetConvId);

    const handlers: DifyHandlers = {
      onChunk: (chunk) => {
        patchMessage(targetConvId, assistantId, (msg) => ({
          ...msg,
          content: msg.content + chunk,
        }));
      },
      onReplace: (text) => {
        patchMessage(targetConvId, assistantId, (msg) => ({ ...msg, content: text }));
      },
      onNodeStarted: (id, title, nodeType) => {
        patchMessage(targetConvId, assistantId, (msg) => {
          const steps = msg.steps ? [...msg.steps] : [];
          const index = steps.findIndex((step) => step.id === id);
          if (index >= 0) {
            steps[index] = { ...steps[index], title, status: 'running' };
          } else {
            steps.push({ id, title, nodeType, status: 'running' });
          }
          return { ...msg, steps };
        });
      },
      onNodeFinished: (id, status) => {
        patchMessage(targetConvId, assistantId, (msg) => ({
          ...msg,
          steps: msg.steps?.map((step) =>
            step.id === id
              ? { ...step, status: status === 'failed' ? ('error' as const) : ('done' as const) }
              : step,
          ),
        }));
      },
      onEnd: ({ conversationId, sources }) => {
        if (conversationId && conversationId !== 'demo-conversation') {
          patchConversation(targetConvId, (conv) => ({ ...conv, difyConversationId: conversationId }));
        }
        patchMessage(targetConvId, assistantId, (msg) =>
          msg.status === 'streaming'
            ? {
                ...msg,
                status: 'done',
                sources: sources && sources.length > 0 ? sources : msg.sources,
              }
            : msg,
        );
      },
    };

    try {
      if (isDemo) {
        await runDemo(query, handlers, controller.signal);
      } else {
        await streamChat({
          query,
          conversationId: difyConversationId,
          accessCode: accessCode || undefined,
          signal: controller.signal,
          handlers,
        });
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError' || controller.signal.aborted) {
        patchMessage(targetConvId, assistantId, (msg) =>
          msg.status === 'streaming' ? { ...msg, status: 'stopped' } : msg,
        );
      } else {
        if (err instanceof ChatError && err.code === 'access_code_required') {
          saveAccessCode('');
          setAccessCode('');
          setGateError('体验码不正确或已失效，请重新输入。');
          setGateOpen(true);
          setDemoMode(true);
        }
        const message = err instanceof Error ? err.message : '分析失败，请稍后重试。';
        patchMessage(targetConvId, assistantId, (msg) => ({
          ...msg,
          status: 'error',
          error: message,
          steps: msg.steps?.map((step) =>
            step.status === 'running' ? { ...step, status: 'error' as const } : step,
          ),
        }));
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setStreamingConvId(null);
      }
    }
  };

  const handleStop = (): void => {
    abortRef.current?.abort();
  };

  const handleNewChat = (): void => {
    setActiveId(null);
    setSidebarOpen(false);
    autoScrollRef.current = true;
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  };

  const handleSelect = (id: string): void => {
    setActiveId(id);
    setSidebarOpen(false);
    autoScrollRef.current = true;
  };

  const handleDelete = (id: string): void => {
    if (id === activeId) {
      if (streamingConvId === id) {
        abortRef.current?.abort();
      }
      setActiveId(null);
    }
    setConversations((prev) => prev.filter((conv) => conv.id !== id));
  };

  const handleRetry = (): void => {
    if (!activeConv) return;
    const messages = activeConv.messages;
    const last = messages[messages.length - 1];
    const lastUser = [...messages].reverse().find((msg) => msg.role === 'user');
    if (!last || last.role !== 'assistant' || !lastUser) return;
    setConversations((prev) =>
      prev.map((conv) =>
        conv.id === activeConv.id
          ? { ...conv, messages: conv.messages.filter((msg) => msg.id !== last.id) }
          : conv,
      ),
    );
    if (effectiveConfig.requiresCode && !accessCode) {
      setGateOpen(true);
      return;
    }
    void send(lastUser.content, { silentUser: true });
  };

  const handleSubmitCode = async (code: string): Promise<void> => {
    if (effectiveConfig.requiresCode) {
      try {
        const res = await fetch('/api/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code }),
        });
        const data = (await res.json().catch(() => ({}))) as { ok?: boolean };
        if (!res.ok || !data.ok) {
          setGateError('体验码不正确，请检查后重试。');
          return;
        }
      } catch {
        setGateError('暂时无法校验体验码，请检查网络后重试。');
        return;
      }
    }
    saveAccessCode(code);
    setAccessCode(code);
    setGateError('');
    setGateOpen(false);
    setDemoMode(false);
  };

  const handleDemoFromGate = (): void => {
    setGateOpen(false);
    setGateError('');
    setDemoMode(true);
  };

  const toggleMode = (): void => {
    if (!liveAvailable) return;
    setDemoMode((value) => !value);
  };

  return (
    <div className="app">
      <Sidebar
        conversations={conversations}
        activeId={activeId}
        onSelect={handleSelect}
        onNew={handleNewChat}
        onDelete={handleDelete}
        mode={mode}
        appName={effectiveConfig.appName}
        streaming={Boolean(streamingConvId)}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="main">
        <header className="topbar">
          <button
            type="button"
            className="icon-btn mobile-menu"
            onClick={() => setSidebarOpen(true)}
            aria-label="打开侧边栏"
          >
            <Menu size={19} />
          </button>
          <div className="topbar-title">
            <span className="topbar-crumb">析数 / 档案</span>
            <h1>{activeConv ? activeConv.title : '新的提问'}</h1>
          </div>
          <div className="topbar-actions">
            {liveAvailable && (
              <button
                type="button"
                className={`mode-pill is-${mode}`}
                onClick={toggleMode}
                title={mode === 'live' ? '点击切换到演示模式' : '点击连接真实 Dify 服务'}
              >
                {mode === 'live' ? <ShieldCheck size={14} /> : <Sparkles size={14} />}
                <span>{mode === 'live' ? 'Dify 在线' : '演示模式'}</span>
                <span className={`status-dot ${mode === 'live' ? 'is-live' : ''}`} />
              </button>
            )}
            {!liveAvailable && configReady && (
              <span className="mode-pill is-demo static">
                <Sparkles size={14} />
                <span>演示模式</span>
              </span>
            )}
            <a
              className="icon-btn github-top"
              href={REPO_URL}
              target="_blank"
              rel="noreferrer noopener"
              title="GitHub 仓库"
            >
              <Github size={18} />
            </a>
          </div>
        </header>

        <div className="chat-scroll" ref={scrollRef} onScroll={handleScroll}>
          <div className="chat-inner">
            {!activeConv || activeConv.messages.length === 0 ? (
              <EmptyState onPick={(question) => void send(question)} demo={isDemo} appName={effectiveConfig.appName} />
            ) : (
              <div className="messages">
                {activeConv.messages.map((message, index) => (
                  <MessageBubble
                    key={message.id}
                    message={message}
                    onRetry={
                      index === activeConv.messages.length - 1 && message.status === 'error'
                        ? handleRetry
                        : undefined
                    }
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        <Composer
          onSend={(text) => void send(text)}
          onStop={handleStop}
          streaming={activeStreaming}
          maxLength={effectiveConfig.maxQueryLength}
          disabled={!configReady || gateOpen}
        />
      </main>

      {gateOpen && configReady && (
        <AccessDialog error={gateError} onSubmit={handleSubmitCode} onDemo={handleDemoFromGate} />
      )}    </div>
  );
}
