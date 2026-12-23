import { useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts/core';
import { BarChart, LineChart, PieChart } from 'echarts/charts';
import {
  DatasetComponent,
  GridComponent,
  LegendComponent,
  TitleComponent,
  TooltipComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsOption } from 'echarts';
import { Check, Code2, Download } from 'lucide-react';
import type { ChartSpec } from '../lib/types';
import { CHART_TYPE_LABEL } from '../lib/charts';

echarts.use([
  LineChart,
  BarChart,
  PieChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
  DatasetComponent,
  CanvasRenderer,
]);

const PALETTE = ['#3557F6', '#12B981', '#F59E0B', '#8B5CF6', '#EC4899', '#0EA5E9', '#64748B'];

interface Props {
  spec: ChartSpec;
}

type EChartsInstance = ReturnType<typeof echarts.init>;

export default function ChartBlock({ spec }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<EChartsInstance | null>(null);
  const [showJson, setShowJson] = useState(false);
  const [copied, setCopied] = useState(false);

  // 标题已经在卡片头部展示，画布内不再重复绘制；下载图片时再临时把标题加回去
  const option = useMemo(() => {
    const rest: Record<string, unknown> = { ...spec.option };
    delete rest.title;
    return {
      color: PALETTE,
      animationDuration: 700,
      animationEasing: 'cubicOut' as const,
      textStyle: {
        fontFamily:
          'Inter, "PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei", "Noto Sans SC", sans-serif',
      },
      ...rest,
    } as EChartsOption;
  }, [spec.option]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const chart = echarts.init(el, undefined, { renderer: 'canvas' });
    chartRef.current = chart;
    chart.setOption(option, true);

    const observer = new ResizeObserver(() => {
      chart.resize();
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, [option]);

  const handleDownload = (): void => {
    const chart = chartRef.current;
    if (!chart) return;
    const titleOption =
      spec.option.title ??
      ({
        text: spec.title,
        left: 12,
        top: 8,
        textStyle: { fontSize: 14, fontWeight: 600, color: '#11151C' },
      } as const);
    chart.setOption({ ...option, title: titleOption, animation: false }, true);
    const url = chart.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#ffffff' });
    chart.setOption(option, true);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${spec.title}.png`;
    link.click();
  };

  const handleCopyJson = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(spec.option, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="chart-card">
      <div className="chart-head">
        <div className="chart-head-title">
          <span className="chart-badge">{CHART_TYPE_LABEL[spec.type]}</span>
          <span className="chart-title">{spec.title}</span>
        </div>
        <div className="chart-actions">
          <button
            type="button"
            className={`icon-btn ${showJson ? 'is-active' : ''}`}
            title={showJson ? '收起图表配置' : '查看 ECharts 配置'}
            onClick={() => setShowJson((value) => !value)}
          >
            <Code2 size={15} />
          </button>
          <button type="button" className="icon-btn" title="下载 PNG 图片" onClick={handleDownload}>
            <Download size={15} />
          </button>
        </div>
      </div>
      <div ref={containerRef} className="chart-canvas" />
      {showJson && (
        <div className="chart-json">
          <div className="chart-json-head">
            <span>ECharts Option</span>
            <button type="button" className="text-btn" onClick={handleCopyJson}>
              {copied ? <Check size={13} /> : <Download size={13} />}
              {copied ? '已复制' : '复制 JSON'}
            </button>
          </div>
          <pre>{JSON.stringify(spec.option, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}
