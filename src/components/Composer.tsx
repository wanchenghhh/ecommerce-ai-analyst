import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Square } from 'lucide-react';

interface Props {
  onSend: (text: string) => void;
  onStop: () => void;
  streaming: boolean;
  maxLength: number;
  disabled?: boolean;
  placeholder?: string;
}

export default function Composer({
  onSend,
  onStop,
  streaming,
  maxLength,
  disabled = false,
  placeholder = '用自然语言提问，例如：各品类销售额占比是多少？',
}: Props) {
  const [value, setValue] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [value]);

  const canSend = value.trim().length > 0 && value.length <= maxLength && !streaming && !disabled;

  const submit = (): void => {
    if (!canSend) return;
    const text = value.trim();
    setValue('');
    onSend(text);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  };

  const nearLimit = value.length > maxLength * 0.8;

  return (
    <div className="composer-wrap">
      <div className={`composer ${streaming ? 'is-streaming' : ''}`}>
        <div className="composer-kicker">
          <span className="composer-kicker-mark" />
          <span>ASK THE ANALYST</span>
        </div>
        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          maxLength={maxLength + 100}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          aria-label="输入你的问题"
        />
        <div className="composer-bar">
          <span className="composer-keys">
            <kbd>Enter</kbd> 发送 <span className="composer-sep">/</span> <kbd>Shift</kbd> +{' '}
            <kbd>Enter</kbd> 换行
          </span>
          <div className="composer-actions">
            {nearLimit && (
              <span className={`composer-count ${value.length > maxLength ? 'is-over' : ''}`}>
                {value.length}/{maxLength}
              </span>
            )}
            {streaming ? (
              <button type="button" className="send-btn is-stop" onClick={onStop} title="停止生成">
                <Square size={13} fill="currentColor" />
              </button>
            ) : (
              <button
                type="button"
                className="send-btn"
                onClick={submit}
                disabled={!canSend}
                title="发送"
              >
                <ArrowUp size={18} strokeWidth={2.4} />
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="composer-foot">
        <span>析数 · E-COMMERCE ANALYST</span>
        <span>AI 生成内容仅供参考，请结合业务数据核对</span>
      </div>
    </div>
  );
}
