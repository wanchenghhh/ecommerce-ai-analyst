import { lazy, Suspense, useMemo, useState } from 'react';
import { BookOpen, Check, Copy, RefreshCw, TriangleAlert } from 'lucide-react';
import type { ChatMessage } from '../lib/types';
import { extractCharts } from '../lib/charts';
import Markdown from './Markdown';
import WorkflowSteps from './WorkflowSteps';

// ECharts 体积较大，仅在真正出现图表时再加载
const ChartBlock = lazy(() => import('./ChartBlock'));

interface Props {
  message: ChatMessage;
  onRetry?: () => void;
}

function formatClock(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function MessageBubble({ message, onRetry }: Props) {
  const [copied, setCopied] = useState(false);
  const streaming = message.status === 'streaming';

  const { charts, cleanText } = useMemo(() => extractCharts(message.content), [message.content]);

  if (message.role === 'user') {
    return (
      <div className="msg msg-user">
        <div className="msg-user-label">
          <span>你的提问</span>
          <span className="msg-user-clock">{formatClock(message.createdAt)}</span>
        </div>
        <div className="msg-user-bubble">{message.content}</div>
      </div>
    );
  }

  const handleCopy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(cleanText || message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="msg msg-assistant">
      <span className="msg-avatar" aria-hidden="true">
        <svg viewBox="0 0 36 36" width="34" height="34" fill="none">
          <rect x="1" y="1" width="34" height="34" rx="9" fill="#16140F" />
          <path
            d="M10.5 25v-7M16.5 25V11M22.5 25v-9.5M28.5 25V7.5"
            stroke="#F0562B"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <div className="msg-assistant-body">
        <div className="msg-meta">
          <span className="msg-author">智能分析师</span>
          <span className="msg-author-en">ANALYST</span>
          {message.mode === 'demo' && <span className="tag tag-demo">演示数据</span>}
          {streaming && (
            <span className="msg-live">
              <span className="msg-live-dot" />
              生成中
            </span>
          )}
          <span className="msg-clock">{formatClock(message.createdAt)}</span>
        </div>

        {message.steps && message.steps.length > 0 && (
          <WorkflowSteps steps={message.steps} streaming={streaming} />
        )}

        {cleanText && (
          <div className="msg-content">
            <Markdown content={cleanText} />
          </div>
        )}

        {charts.length > 0 && (
          <div className="chart-grid">
            {charts.map((chart) => (
              <Suspense key={chart.id} fallback={<div className="chart-skeleton">图表加载中…</div>}>
                <ChartBlock spec={chart} />
              </Suspense>
            ))}
          </div>
        )}

        {streaming && !cleanText && charts.length === 0 && (
          <div className="thinking">
            <span className="thinking-dot" />
            <span className="thinking-dot" />
            <span className="thinking-dot" />
            <span>正在理解问题并检索数据…</span>
          </div>
        )}

        {message.status === 'stopped' && !cleanText && <p className="msg-note">已停止生成</p>}

        {message.error && (
          <div className="msg-error">
            <TriangleAlert size={16} />
            <div className="msg-error-body">
              <p>{message.error}</p>
              {onRetry && (
                <button type="button" className="text-btn" onClick={onRetry}>
                  <RefreshCw size={13} />
                  重新提问
                </button>
              )}
            </div>
          </div>
        )}

        {message.sources && message.sources.length > 0 && (
          <details className="sources">
            <summary>
              <BookOpen size={14} />
              <span>知识来源</span>
              <span className="sources-en">SOURCES</span>
              <span className="sources-count">
                {String(message.sources.length).padStart(2, '0')}
              </span>
            </summary>
            <div className="sources-list">
              {message.sources.map((source, index) => (
                <div key={source.id} className="source-card">
                  <span className="source-index">{String(index + 1).padStart(2, '0')}</span>
                  <div className="source-main">
                    <div className="source-head">
                      <span className="source-title">{source.title}</span>
                      {typeof source.score === 'number' && (
                        <span className="source-score">
                          相关度 {(source.score * 100).toFixed(0)}%
                        </span>
                      )}
                    </div>
                    <div className="source-dataset">{source.dataset}</div>
                    {source.content && <p className="source-content">{source.content}</p>}
                  </div>
                </div>
              ))}
            </div>
          </details>
        )}

        {!streaming && cleanText && (
          <div className="msg-footer">
            <button type="button" className="text-btn" onClick={handleCopy}>
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? '已复制' : '复制回答'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
