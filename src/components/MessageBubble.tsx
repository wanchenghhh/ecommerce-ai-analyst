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

export default function MessageBubble({ message, onRetry }: Props) {
  const [copied, setCopied] = useState(false);
  const streaming = message.status === 'streaming';

  const { charts, cleanText } = useMemo(() => extractCharts(message.content), [message.content]);

  if (message.role === 'user') {
    return (
      <div className="msg msg-user">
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
      <div className="msg-avatar" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="17" height="17" fill="none">
          <rect x="5" y="16" width="5" height="11" rx="2" fill="currentColor" opacity="0.62" />
          <rect x="13.5" y="10" width="5" height="17" rx="2" fill="currentColor" />
          <rect x="22" y="5" width="5" height="22" rx="2" fill="currentColor" opacity="0.86" />
        </svg>
      </div>
      <div className="msg-assistant-body">
        <div className="msg-meta">
          <span className="msg-author">智能分析师</span>
          {message.mode === 'demo' && <span className="tag tag-demo">演示数据</span>}
          {streaming && <span className="msg-live">生成中</span>}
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

        {message.status === 'stopped' && !cleanText && (
          <p className="msg-note">已停止生成</p>
        )}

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
              知识来源 · {message.sources.length} 条
            </summary>
            <div className="sources-list">
              {message.sources.map((source) => (
                <div key={source.id} className="source-card">
                  <div className="source-head">
                    <span className="source-title">{source.title}</span>
                    {typeof source.score === 'number' && (
                      <span className="source-score">相关度 {(source.score * 100).toFixed(0)}%</span>
                    )}
                  </div>
                  <div className="source-dataset">{source.dataset}</div>
                  {source.content && <p className="source-content">{source.content}</p>}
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
