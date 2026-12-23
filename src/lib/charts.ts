import type { ChartSpec, ChartType } from './types';

/**
 * 从 Dify 工作流的回答文本里提取 ECharts option。
 * 工作流里的 echarts 插件会把图表配置作为文本拼进回答，这里把它"变回"可交互图表。
 */

export function isEChartsOption(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const option = value as Record<string, unknown>;
  if (!Array.isArray(option.series) || option.series.length === 0) return false;
  const hasCartesian = Boolean(option.xAxis || option.yAxis || option.grid || option.dataset);
  const hasNonCartesian = option.series.some((series) => {
    if (!series || typeof series !== 'object') return false;
    const type = (series as { type?: string }).type;
    return type === 'pie' || type === 'gauge' || type === 'funnel' || type === 'radar';
  });
  return hasCartesian || hasNonCartesian || Boolean(option.tooltip || option.legend);
}

function readTitle(option: Record<string, unknown>): string {
  const title = option.title;
  const pick = (value: unknown): string => {
    if (typeof value === 'string') return value;
    if (Array.isArray(value)) {
      for (const item of value) {
        const text = pick(item);
        if (text) return text;
      }
      return '';
    }
    if (value && typeof value === 'object') {
      const record = value as Record<string, unknown>;
      if (typeof record.text === 'string') return record.text;
      if (record.text && typeof record.text === 'object') {
        return String((record.text as { text?: string }).text ?? '');
      }
    }
    return '';
  };
  return pick(title).trim();
}

function readChartType(option: Record<string, unknown>): ChartType {
  const first = Array.isArray(option.series) ? option.series[0] : undefined;
  const type = first && typeof first === 'object' ? (first as { type?: string }).type : '';
  if (type === 'line' || type === 'bar' || type === 'pie') return type;
  if (!type && (option.xAxis || option.yAxis)) {
    // Dify echarts 插件可能省略 series.type（默认 line）
    return 'line';
  }
  return 'other';
}

/** 在文本中寻找括号配对的 JSON 片段（正确处理字符串与转义） */
function findJsonSpans(text: string): Array<{ start: number; end: number; raw: string }> {
  const spans: Array<{ start: number; end: number; raw: string }> = [];
  let index = 0;
  while (index < text.length) {
    const start = text.indexOf('{', index);
    if (start === -1) break;
    let depth = 0;
    let inString = false;
    let escaped = false;
    let end = -1;
    for (let i = start; i < text.length; i++) {
      const char = text[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (char === '\\') escaped = true;
        else if (char === '"') inString = false;
        continue;
      }
      if (char === '"') inString = true;
      else if (char === '{') depth++;
      else if (char === '}') {
        depth--;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    if (end === -1) break; // 流式输出尚未闭合，等下一次
    spans.push({ start, end: end + 1, raw: text.slice(start, end + 1) });
    index = end + 1;
  }
  return spans;
}

/**
 * 去掉部分推理模型（如 qwen 思考模式）在正文中输出的  推理内容。
 * 流式阶段可能只有未闭合的  标签，一并隐藏，避免原始标签闪现。
 */
export function stripReasoning(text: string): string {
  const OPEN = String.fromCharCode(60) + 'think' + String.fromCharCode(62);
  const CLOSE = String.fromCharCode(60) + '/think' + String.fromCharCode(62);
  let out = text;
  // 成对去掉推理段落；流式阶段尚未闭合时，从开标签处截断
  for (;;) {
    const s = out.indexOf(OPEN);
    if (s === -1) break;
    const e = out.indexOf(CLOSE, s + OPEN.length);
    if (e === -1) {
      out = out.slice(0, s);
      break;
    }
    out = out.slice(0, s) + out.slice(e + CLOSE.length);
  }
  // 流式输出中刚出现的半个标签（如 "<thi"、"</thi"），暂不显示
  const lt = out.lastIndexOf(String.fromCharCode(60));
  if (lt !== -1) {
    const tail = out.slice(lt);
    if (OPEN.startsWith(tail) || CLOSE.startsWith(tail)) out = out.slice(0, lt);
  }
  return out.replace(/^\s+/, '');
}

export function extractCharts(content: string): { charts: ChartSpec[]; cleanText: string } {
  content = stripReasoning(content);

  const charts: ChartSpec[] = [];
  const removal: Array<[number, number]> = [];
  let counter = 0;

  const register = (raw: string, start: number, end: number): void => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return;
    }
    if (!isEChartsOption(parsed)) return;
    const option = parsed as Record<string, unknown>;
    const title = readTitle(option) || `数据图表 ${charts.length + 1}`;
    charts.push({
      id: `chart-${++counter}-${title.slice(0, 12)}`,
      title,
      type: readChartType(option),
      option,
    });
    removal.push([start, end]);
  };

  // 1) 优先处理 fenced code block 里的图表 JSON
  const fenceRegex = /```[a-zA-Z0-9_-]*\s*\n?([\s\S]*?)```/g;
  const fencedSpans: Array<[number, number]> = [];
  let match: RegExpExecArray | null;
  while ((match = fenceRegex.exec(content)) !== null) {
    const inner = match[1];
    const innerStart = match.index + match[0].indexOf(inner);
    const trimmed = inner.trim();
    if (trimmed.startsWith('{')) {
      const objectStart = inner.indexOf('{');
      const objectEnd = inner.lastIndexOf('}');
      if (objectStart !== -1 && objectEnd > objectStart) {
        const before = charts.length;
        register(
          inner.slice(objectStart, objectEnd + 1),
          match.index + innerStart + objectStart,
          match.index + innerStart + objectEnd + 1,
        );
        if (charts.length > before) {
          // 连同围栏一起移除
          removal.pop();
          removal.push([match.index, match.index + match[0].length]);
          fencedSpans.push([match.index, match.index + match[0].length]);
        }
      }
    }
  }

  // 2) 再扫描裸 JSON 对象（echarts 插件的默认输出形态）
  for (const span of findJsonSpans(content)) {
    const insideFence = fencedSpans.some(([s, e]) => span.start >= s && span.end <= e);
    if (insideFence) continue;
    const already = removal.some(([s, e]) => span.start >= s && span.end <= e);
    if (already) continue;
    register(span.raw, span.start, span.end);
  }

  if (charts.length === 0) {
    return { charts, cleanText: content };
  }

  // 按位置倒序删除
  removal.sort((a, b) => b[0] - a[0]);
  let cleanText = content;
  for (const [start, end] of removal) {
    cleanText = cleanText.slice(0, start) + cleanText.slice(end);
  }
  cleanText = cleanText
    .replace(/(?:^|\n)\s*(?:输出图表为|图表配置|ECharts\s*Option)\s*[:：]?\s*(?=\n|$)/gi, '\n')
    .replace(/```[a-zA-Z0-9_-]*\s*```/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { charts, cleanText };
}

export const CHART_TYPE_LABEL: Record<ChartType, string> = {
  line: '折线图',
  bar: '柱状图',
  pie: '饼图',
  other: '图表',
};
