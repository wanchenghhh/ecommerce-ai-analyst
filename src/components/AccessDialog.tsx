import { useState } from 'react';
import { KeyRound, Sparkles } from 'lucide-react';

interface Props {
  error?: string;
  onSubmit: (code: string) => void | Promise<void>;
  onDemo: () => void;
}

export default function AccessDialog({ error, onSubmit, onDemo }: Props) {
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (!code.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit(code.trim());
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="access-title">
        <div className="modal-head">
          <span className="modal-icon">
            <KeyRound size={20} />
          </span>
          <div className="modal-head-text">
            <span className="modal-kicker">RESTRICTED ACCESS</span>
            <h2 id="access-title">输入体验码</h2>
          </div>
        </div>
        <p className="modal-desc">
          这是一个公开的在线演示站点，请输入访问体验码后开始提问；没有体验码也可以先用演示模式体验完整交互。
        </p>
        <form onSubmit={handleSubmit}>
          <label className="modal-label" htmlFor="access-code">
            ACCESS CODE / 体验码
          </label>
          <input
            id="access-code"
            className="modal-input"
            type="password"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="请输入体验码"
            disabled={submitting}
            autoFocus
          />
          {error && <p className="modal-error">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onDemo} disabled={submitting}>
              <Sparkles size={15} />
              先体验演示模式
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!code.trim() || submitting}
            >
              {submitting ? '校验中…' : '确认并开始'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
