import { useEffect, useState } from 'react';
import { Check, ChevronDown, CircleAlert, LoaderCircle } from 'lucide-react';
import type { WorkflowStep } from '../lib/types';

interface Props {
  steps: WorkflowStep[];
  streaming: boolean;
}

export default function WorkflowSteps({ steps, streaming }: Props) {
  const [open, setOpen] = useState(false);

  // 开始新一轮分析时自动展开，结束后自动收起
  useEffect(() => {
    if (streaming) setOpen(true);
    else setOpen(false);
  }, [streaming]);

  if (steps.length === 0) return null;

  const running = steps.find((step) => step.status === 'running');
  const hasError = steps.some((step) => step.status === 'error');
  const doneCount = steps.filter((step) => step.status === 'done').length;

  return (
    <div className="steps">
      <button type="button" className="steps-summary" onClick={() => setOpen((value) => !value)}>
        <span className={`steps-dot ${streaming ? 'is-live' : hasError ? 'is-error' : 'is-done'}`} />
        <span className="steps-label">PIPELINE</span>
        <span className="steps-summary-text">
          {streaming
            ? running
              ? `正在执行：${running.title}`
              : '正在调度工作流…'
            : `已完成 ${doneCount} 步分析`}
        </span>
        <span className="steps-toggle">
          {open ? '收起' : '详情'}
          <ChevronDown size={13} className={`steps-chevron ${open ? 'is-open' : ''}`} />
        </span>
      </button>
      {open && (
        <ol className="steps-list">
          {steps.map((step, index) => (
            <li key={step.id} className={`step-item is-${step.status}`}>
              <span className="step-index">{String(index + 1).padStart(2, '0')}</span>
              <span className="step-marker">
                {step.status === 'running' ? (
                  <LoaderCircle size={13} className="spin" />
                ) : step.status === 'done' ? (
                  <Check size={12} />
                ) : (
                  <CircleAlert size={12} />
                )}
              </span>
              <span className="step-title">{step.title}</span>
              {step.status === 'running' && <span className="step-tag">运行中</span>}
              {step.status === 'error' && <span className="step-tag is-error">失败</span>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
