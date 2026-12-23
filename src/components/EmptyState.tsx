import { ArrowUpRight, BookOpen, PieChart, TrendingUp, Trophy } from 'lucide-react';

const SUGGESTIONS = [
  {
    icon: TrendingUp,
    tag: '趋势分析',
    question: '最近 7 天销售额的每日趋势是怎样的？',
    tone: 'blue',
  },
  {
    icon: PieChart,
    tag: '占比构成',
    question: '各品类销售额占比是多少？',
    tone: 'green',
  },
  {
    icon: Trophy,
    tag: '商品排行',
    question: '销售额最高的 10 个商品是哪些？',
    tone: 'amber',
  },
  {
    icon: BookOpen,
    tag: '商品知识',
    question: '主推商品有哪些核心卖点？',
    tone: 'violet',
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
      <div className="empty-eyebrow">
        <span className="eyebrow-dot" />
        DIFY WORKFLOW × RAGFLOW × ECHARTS
      </div>
      <h1 className="empty-title">
        把问题交给数据，
        <br />
        把结论交给你。
      </h1>
      <p className="empty-subtitle">
        {appName}
        用自然语言连接你的电商数据库：自动完成意图识别、SQL 生成、数据查询、图表可视化与知识库检索，像和数据分析师聊天一样了解经营情况。
      </p>

      <div className="pipeline" aria-label="分析流程">
        {PIPELINE.map((node, index) => (
          <div className="pipeline-item" key={node.label}>
            <div className="pipeline-node">
              <span className="pipeline-label">{node.label}</span>
              <span className="pipeline-sub">{node.sub}</span>
            </div>
            {index < PIPELINE.length - 1 && <span className="pipeline-link" />}
          </div>
        ))}
      </div>

      <div className="suggestions">
        {SUGGESTIONS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.question}
              type="button"
              className={`suggestion tone-${item.tone}`}
              onClick={() => onPick(item.question)}
            >
              <span className="suggestion-icon">
                <Icon size={18} />
              </span>
              <span className="suggestion-body">
                <span className="suggestion-tag">{item.tag}</span>
                <span className="suggestion-text">{item.question}</span>
              </span>
              <ArrowUpRight size={16} className="suggestion-arrow" />
            </button>
          );
        })}
      </div>

      {demo && (
        <p className="empty-demo-note">
          当前为演示模式，回答与图表均来自内置示例数据；连接 Dify 后将查询你的真实业务数据库。
        </p>
      )}
    </div>
  );
}
