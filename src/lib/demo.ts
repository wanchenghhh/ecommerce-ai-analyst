import type { Source } from './types';
import type { DifyHandlers } from './dify';

/**
 * 演示模式：未连接 Dify 时使用内置示例数据，方便在 GitHub / Vercel 上直接体验交互与可视化。
 * 数据均为虚构示例，不代表真实经营情况。
 */

const TREND_OPTION = {
  title: { text: '近 7 天销售额趋势' },
  color: ['#F0562B'],
  tooltip: { trigger: 'axis', valueFormatter: '¥{c}' },
  grid: { left: 12, right: 16, top: 24, bottom: 8, containLabel: true },
  xAxis: {
    type: 'category',
    boundaryGap: false,
    data: ['03-17', '03-18', '03-19', '03-20', '03-21', '03-22', '03-23'],
    axisLine: { lineStyle: { color: '#D9D2C3' } },
    axisTick: { show: false },
    axisLabel: { color: '#8C8578' },
  },
  yAxis: {
    type: 'value',
    splitLine: { lineStyle: { color: '#E8E2D5', type: 'dashed' } },
    axisLabel: { color: '#8C8578', formatter: '¥{value}' },
  },
  series: [
    {
      name: '销售额',
      type: 'line',
      smooth: true,
      symbol: 'circle',
      symbolSize: 7,
      data: [62840, 71450, 68920, 79680, 87300, 96480, 113150],
      lineStyle: { width: 3 },
      areaStyle: {
        color: {
          type: 'linear',
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [
            { offset: 0, color: 'rgba(240,86,43,0.22)' },
            { offset: 1, color: 'rgba(240,86,43,0.02)' },
          ],
        },
      },
    },
  ],
};

const CATEGORY_PIE_OPTION = {
  title: { text: '各品类销售额占比' },
  color: ['#F0562B', '#1F4D3D', '#D9A441', '#4A5D7E', '#C97B54', '#16140F'],
  tooltip: { trigger: 'item', formatter: '{b}<br/>销售额 ¥{c}（{d}%）' },
  legend: {
    left: 12,
    top: 'middle',
    orient: 'vertical',
    icon: 'roundRect',
    itemWidth: 10,
    itemHeight: 10,
    itemGap: 13,
    textStyle: { color: '#3B382F', fontSize: 11.5 },
  },
  series: [
    {
      name: '品类销售额',
      type: 'pie',
      radius: ['46%', '78%'],
      center: ['58%', '50%'],
      avoidLabelOverlap: true,
      itemStyle: { borderRadius: 8, borderColor: '#FBF9F4', borderWidth: 3 },
      label: {
        show: true,
        formatter: '{b}\n{d}%',
        color: '#3B382F',
        fontSize: 11,
        lineHeight: 15,
        fontWeight: 600,
      },
      labelLine: { length: 10, length2: 10, lineStyle: { color: '#B7AE9E' } },
      data: [
        { value: 198600, name: '面部护理' },
        { value: 142300, name: '彩妆香氛' },
        { value: 98600, name: '个护清洁' },
        { value: 76500, name: '食品保健' },
        { value: 48200, name: '家居日用' },
        { value: 35800, name: '身体护理' },
      ],
    },
  ],
};

const RANKING_BAR_OPTION = {
  title: { text: '商品销售额 Top 6' },
  color: ['#F0562B'],
  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: '¥{c}' },
  grid: { left: 12, right: 32, top: 16, bottom: 8, containLabel: true },
  xAxis: {
    type: 'value',
    splitLine: { lineStyle: { color: '#E8E2D5', type: 'dashed' } },
    axisLabel: { color: '#8C8578', formatter: '¥{value}' },
  },
  yAxis: {
    type: 'category',
    inverse: true,
    data: ['修护精华 30ml', '玻尿酸面膜 10片', '氨基酸洁面 120g', '持妆粉底液', '防晒乳 SPF50+', '香氛护手霜'],
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: { color: '#3B382F' },
  },
  series: [
    {
      name: '销售额',
      type: 'bar',
      barWidth: 14,
      itemStyle: { borderRadius: [0, 6, 6, 0] },
      data: [128450, 96320, 74810, 63540, 51980, 42760],
    },
  ],
};

interface DemoScenario {
  match: RegExp;
  steps: Array<{ id: string; title: string; type: string }>;
  content: string;
  sources?: Source[];
}

const SCENARIOS: DemoScenario[] = [
  {
    match: /趋势|走势|变化|每天|每日|近\s*7\s*天|近\s*30\s*天/,
    steps: [
      { id: 'demo-intent', title: '用户意图分析', type: 'llm' },
      { id: 'demo-schema', title: '读取表结构与示例数据', type: 'tool' },
      { id: 'demo-sql', title: '根据用户问题输出 SQL', type: 'llm' },
      { id: 'demo-query', title: '执行数据库查询', type: 'tool' },
      { id: 'demo-chart', title: '生成 ECharts 图表', type: 'tool' },
    ],
    content: `根据 \`orders\` 表的查询结果，最近 7 天销售额整体呈**稳步上升**态势：

- 近 7 天累计销售额 **¥584,320**，较前 7 天增长 **12.6%**
- 3 月 23 日达到区间峰值 **¥113,150**，主要由「春季焕新」专场带动
- 日均销售额约 **¥83,474**，周末两天贡献了全周 **35.8%** 的成交

**经营建议**：延续周末专场节奏，把高转化的「面部护理」组合加入日常货架，同时关注 3 月 19 日的小幅回落是否与投放节奏有关。

\`\`\`json
${JSON.stringify(TREND_OPTION, null, 2)}
\`\`\``,
    sources: [
      {
        id: 'demo-src-1',
        title: '销售分析口径说明.md',
        dataset: '运营知识库 · RAGFlow',
        content: '销售额 = 订单实付金额之和，剔除已取消与已退款订单；日期按 order_time 的自然日统计。',
        score: 0.91,
      },
    ],
  },
  {
    match: /占比|比例|构成|份额|分布/,
    steps: [
      { id: 'demo-intent', title: '用户意图分析', type: 'llm' },
      { id: 'demo-schema', title: '读取表结构与示例数据', type: 'tool' },
      { id: 'demo-sql', title: '根据用户问题输出 SQL', type: 'llm' },
      { id: 'demo-query', title: '执行数据库查询', type: 'tool' },
      { id: 'demo-chart', title: '生成 ECharts 图表', type: 'tool' },
    ],
    content: `本季度各品类销售额合计 **¥600,000**，结构如下：

- **面部护理**以 ¥198,600 排名第一，占比 **33.1%**，是绝对主力品类
- **彩妆香氛**占比 **23.7%**，位列第二；其中香水类目同比增速最快
- **个护清洁**与**食品保健**合计贡献 **29.2%**，适合作为凑单与复购引流品类

**经营建议**：主推资源继续向面部护理倾斜；彩妆香氛可通过小样组合提升连带率，家居日用则适合做会员权益赠品。

\`\`\`json
${JSON.stringify(CATEGORY_PIE_OPTION, null, 2)}
\`\`\``,
    sources: [
      {
        id: 'demo-src-2',
        title: '品类划分与归属规则.pdf',
        dataset: '运营知识库 · RAGFlow',
        content: '品类按商品主类目归属统计，跨类目套装按销售额占比最高的一级类目计入，退款订单在统计日冲减。',
        score: 0.88,
      },
    ],
  },
  {
    match: /卖点|知识|成分|面料|功效|怎么用|适合|售后|退换|知识库/,
    steps: [
      { id: 'demo-intent', title: '用户意图分析', type: 'llm' },
      { id: 'demo-rag', title: '知识检索（RAGFlow）', type: 'knowledge-retrieval' },
      { id: 'demo-answer', title: '基于知识库生成回答', type: 'llm' },
    ],
    content: `根据商品知识库中的资料，主推款「修护精华 30ml」的核心卖点可以总结为三点：

1. **核心成分**：5% 泛醇 + 积雪草提取物，主打舒缓修护，适合换季与熬夜后的屏障护理
2. **适用人群**：敏感肌可用，官方建议每日早晚各一次，搭配同系列保湿霜效果更好
3. **差异点**：无香精、无酒精配方，第三方检测显示连续使用 28 天角质层含水量提升 23%

**话术建议**：对敏感肌用户优先强调「温和无刺激 + 屏障修护」，对成分党则突出 5% 泛醇的足量添加。`,
    sources: [
      {
        id: 'demo-src-3',
        title: '2026 春季商品知识手册.pdf',
        dataset: '商品知识库 · RAGFlow',
        content: '修护精华 30ml：核心成分 5% 泛醇、积雪草提取物；无香精无酒精；敏感肌适用；建议每日早晚使用。',
        score: 0.93,
      },
      {
        id: 'demo-src-4',
        title: '客服高频问答整理.docx',
        dataset: '商品知识库 · RAGFlow',
        content: 'Q：敏感肌可以用吗？A：可以，配方无香精无酒精，建议首次使用先做耳后测试。',
        score: 0.86,
      },
      {
        id: 'demo-src-5',
        title: '商品详情页卖点摘录.md',
        dataset: '商品知识库 · RAGFlow',
        content: '修护精华 30ml：5% 泛醇 + 积雪草提取物，舒缓修护屏障；无香精无酒精；建议早晚各一次。',
        score: 0.81,
      },
    ],
  },
  {
    match: /.*/,
    steps: [
      { id: 'demo-intent', title: '用户意图分析', type: 'llm' },
      { id: 'demo-schema', title: '读取表结构与示例数据', type: 'tool' },
      { id: 'demo-sql', title: '根据用户问题输出 SQL', type: 'llm' },
      { id: 'demo-query', title: '执行数据库查询', type: 'tool' },
      { id: 'demo-chart', title: '生成 ECharts 图表', type: 'tool' },
    ],
    content: `按销售额对商品进行排名，Top 6 商品合计贡献 **¥457,860**：

- **修护精华 30ml** 以 ¥128,450 位居第一，领先第二名约 **33%**
- 榜单前三是面部护理与个护类目，说明高客单 + 高复购商品是当前核心增长引擎
- 第 4-6 名差距较小，适合通过组合装或满减活动进一步拉开

**经营建议**：为 Top 3 商品设置专属库存预警线，避免大促期间断货；对第 4-6 名尝试捆绑销售提升客单价。

\`\`\`json
${JSON.stringify(RANKING_BAR_OPTION, null, 2)}
\`\`\``,
  },
];

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export async function runDemo(
  query: string,
  handlers: DifyHandlers,
  signal?: AbortSignal,
): Promise<void> {
  const scenario = SCENARIOS.find((item) => item.match.test(query)) || SCENARIOS[SCENARIOS.length - 1];

  for (const step of scenario.steps) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    handlers.onNodeStarted(step.id, step.title, step.type);
    await sleep(220 + Math.random() * 240, signal);
    handlers.onNodeFinished(step.id, 'succeeded');
  }

  const chunks = scenario.content.match(/[\s\S]{1,6}/g) || [];
  for (const chunk of chunks) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    handlers.onChunk(chunk);
    await sleep(12, signal);
  }

  handlers.onEnd({
    conversationId: 'demo-conversation',
    sources: scenario.sources || [],
  });
}
