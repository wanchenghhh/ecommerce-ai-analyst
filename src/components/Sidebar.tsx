import { Github, Plus, ShieldCheck, Sparkles, Trash2, X } from 'lucide-react';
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
  return `${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`;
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
          <span className="brand-glyph" aria-hidden="true">
            <svg viewBox="0 0 36 36" width="34" height="34" fill="none">
              <rect x="1" y="1" width="34" height="34" rx="9" fill="#F0562B" />
              <path
                d="M10.5 25v-7M16.5 25V11M22.5 25v-9.5M28.5 25V7.5"
                stroke="#16140F"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <div className="brand-text">
            <span className="brand-name">析数</span>
            <span className="brand-sub">ANALYTICS DESK</span>
          </div>
          <button type="button" className="sidebar-close" onClick={onClose} aria-label="关闭侧边栏">
            <X size={18} />
          </button>
        </div>

        <button type="button" className="new-chat" onClick={onNew}>
          <span className="new-chat-main">
            <Plus size={16} strokeWidth={2.4} />
            新的提问
          </span>
          <span className="new-chat-hint">NEW</span>
        </button>

        <div className="history-head">
          <span>档案 · INQUIRIES</span>
          <span className="history-count">{String(conversations.length).padStart(2, '0')}</span>
        </div>

        <div className="history">
          {conversations.length === 0 && (
            <div className="history-empty">
              <span className="history-empty-mark">—</span>
              <span>还没有记录。问一个业务问题，这里会保存你的每一次分析。</span>
            </div>
          )}
          {conversations.map((conv, index) => (
            <div
              key={conv.id}
              className={`history-item ${conv.id === activeId ? 'is-active' : ''}`}
            >
              <button type="button" className="history-main" onClick={() => onSelect(conv.id)}>
                <span className="history-index">
                  {String(conversations.length - index).padStart(2, '0')}
                </span>
                <span className="history-body">
                  <span className="history-title">{conv.title}</span>
                  <span className="history-time">{formatTime(conv.updatedAt)}</span>
                </span>
              </button>
              <button
                type="button"
                className="history-delete"
                title="删除对话"
                onClick={() => onDelete(conv.id)}
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>

        <div className="sidebar-footer">
          <div className={`status-card is-${mode}`}>
            <div className="status-kicker">SYSTEM</div>
            <div className="status-row">
              <span className={`status-dot ${streaming ? 'is-pulsing' : ''}`} />
              <span className="status-value">{mode === 'live' ? 'Dify 在线' : '演示模式'}</span>
              {mode === 'live' ? <ShieldCheck size={14} /> : <Sparkles size={14} />}
            </div>
            <p>
              {mode === 'live'
                ? `${appName} · 流式输出 · RAGFlow 知识检索`
                : '未连接 Dify，当前使用内置示例数据体验交互'}
            </p>
          </div>
          <a className="github-link" href={REPO_URL} target="_blank" rel="noreferrer noopener">
            <Github size={14} />
            <span>源码与部署文档</span>
          </a>
        </div>
      </aside>
    </>
  );
}
