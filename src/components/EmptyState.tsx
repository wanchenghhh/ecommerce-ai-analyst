import { ArrowUpRight } from 'lucide-react';

const SUGGESTIONS = [
  {
    tag: '趋势分析',
    en: 'TREND',
    question: '最近 7 天销售额的每日趋势是怎样的？',
  },
  {
    tag: '占比构成',
    en: 'MIX',
    question: '各品类销售额占比是多少？',
  },
  {
    tag: '商品排行',
    en: 'RANKING',
    question: '销售额最高的 10 个商品是哪些？',
  },
  {
    tag: '商品知识',
    en: 'KNOWLEDGE',
    question: '主推商品有哪些核心卖点？',
  },
];

const PIPELINE = [
  { label: '意图识别', sub: 'LLM Router' },
  { label: 'Text-to-SQL', sub: 'Schema Linking' },
  { label: '数据查询', sub: 'MySQL' },
  { label: '图表生成', sub: 'ECharts' },
  { label: '知识检索', sub: 'RAGFlow' },
];

interface Props {
  onPick: (question: string) => void;
  demo: boolean;
  appName: string;
}

export default function EmptyState({ onPick, demo, appName }: Props) {
  return (
    <div className="empty">
      <div className="cover">
        <span className="cover-ornament" aria-hidden="true">
          01
        </span>
        <div className="cover-kicker">
          <span className="cover-kicker-strong">ISSUE Nº 01</span>
          <span className="cover-kicker-dot" />
          <span>电商经营分析 · E-COMMERCE INTELLIGENCE</span>
        </div>

        <h1 className="cover-title">
          <span className="cover-line">把问题交给数据，</span>
          <span className="cover-line is-accent">把结论交给你。</span>
        </h1>

        <div className="cover-bottom">
          <p className="cover-sub">
            {appName}。用自然语言连接你的电商数据库，自动完成意图识别、SQL
            生成、数据查询、图表可视化与知识库检索——像和一位资深数据分析师对话一样，读懂每一笔经营。
          </p>

          <div className="cover-pipeline">
            <div className="cover-pipeline-head">
              <span>分析管线 / PIPELINE</span>
              <span className="pipeline-count">05 STAGES</span>
            </div>
            <ol className="pipeline">
              {PIPELINE.map((node, index) => (
                <li className="pipeline-item" key={node.label}>
                  <span className="pipeline-num">{String(index + 1).padStart(2, '0')}</span>
                  <span className="pipeline-copy">
                    <span className="pipeline-label">{node.label}</span>
                    <span className="pipeline-sub">{node.sub}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>

      <aside className="query-panel">
        <div className="query-panel-head">
          <h2 className="query-panel-title">试试这样问</h2>
          <span className="query-panel-en">SAMPLE INQUIRIES</span>
        </div>

        <div className="query-list">
          {SUGGESTIONS.map((item, index) => (
            <button
              key={item.question}
              type="button"
              className="query-item"
              onClick={() => onPick(item.question)}
            >
              <span className="query-num">{String(index + 1).padStart(2, '0')}</span>
              <span className="query-body">
                <span className="query-tag">
                  {item.tag} · {item.en}
                </span>
                <span className="query-text">{item.question}</span>
              </span>
              <ArrowUpRight size={19} className="query-arrow" />
            </button>
          ))}
        </div>

        <p className="query-note">
          <span className="query-note-mark">✳</span>
          {demo
            ? '当前为演示模式，回答与图表来自内置示例数据；连接 Dify 后将查询你的真实业务数据库。'
            : '已连接 Dify 工作流，所有问题将实时查询你的业务数据库并给出图表与经营结论。'}
        </p>
      </aside>
    </div>
  );
}
