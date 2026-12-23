import { Github, MessageSquare, Plus, ShieldCheck, Sparkles, Trash2, X } from 'lucide-react';
import type { Conversation } from '../lib/types';
import { REPO_URL } from '../lib/links';

interface Props {
  conversations: Conversation[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  mode: 'live' | 'demo';
  appName: string;
  streaming: boolean;
  open: boolean;
  onClose: () => void;
}

function formatTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  if (diff < 60 * 1000) return '刚刚';
  if (diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)} 分钟前`;
  const date = new Date(timestamp);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  }
  return `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export default function Sidebar({
  conversations,
  activeId,
  onSelect,
  onNew,
  onDelete,
  mode,
  appName,
  streaming,
  open,
  onClose,
}: Props) {
  return (
    <>
      {open && <div className="sidebar-backdrop" onClick={onClose} />}
      <aside className={`sidebar ${open ? 'is-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" width="20" height="20" fill="none">
              <rect x="4" y="16" width="5" height="11" rx="2" fill="currentColor" opacity="0.55" />
              <rect x="13" y="10" width="5" height="17" rx="2" fill="currentColor" />
              <rect x="22" y="4" width="5" height="23" rx="2" fill="currentColor" opacity="0.8" />
            </svg>
          </div>
          <div className="brand-text">
            <span className="brand-name">析数 Copilot</span>
            <span className="brand-sub">E-commerce AI Analyst</span>
          </div>
          <button type="button" className="sidebar-close" onClick={onClose} aria-label="关闭侧边栏">
            <X size={18} />
          </button>
        </div>

        <button type="button" className="new-chat" onClick={onNew}>
          <Plus size={16} />
          新建对话
        </button>

        <div className="history-label">
          <span>最近对话</span>
          <span className="history-count">{conversations.length}</span>
        </div>

        <div className="history">
          {conversations.length === 0 && (
            <div className="history-empty">
              <MessageSquare size={16} />
              <span>还没有对话，问一个业务问题开始吧</span>
            </div>
          )}
          {conversations.map((conv) => (
            <div
              key={conv.id}
              className={`history-item ${conv.id === activeId ? 'is-active' : ''}`}
            >
              <button type="button" className="history-main" onClick={() => onSelect(conv.id)}>
                <span className="history-title">{conv.title}</span>
                <span className="history-time">{formatTime(conv.updatedAt)}</span>
              </button>
              <button
                type="button"
                className="history-delete"
                title="删除对话"
                onClick={() => onDelete(conv.id)}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>

        <div className="sidebar-footer">
          <div className={`status-card is-${mode}`}>
            <div className="status-row">
              {mode === 'live' ? <ShieldCheck size={15} /> : <Sparkles size={15} />}
              <span>{mode === 'live' ? 'Dify 工作流已连接' : '演示模式'}</span>
              <span className={`status-dot ${streaming ? 'is-pulsing' : ''}`} />
            </div>
            <p>
              {mode === 'live'
                ? `${appName} · 流式输出 · RAGFlow 知识检索`
                : '未连接 Dify，当前使用内置示例数据体验交互'}
            </p>
          </div>
          <a className="github-link" href={REPO_URL} target="_blank" rel="noreferrer noopener">
            <Github size={15} />
            <span>查看源码与部署文档</span>
          </a>
        </div>
      </aside>
    </>
  );
}
