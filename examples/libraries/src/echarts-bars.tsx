import { ChartLoader, LoadingRegion } from '@dotquilt/react';
import { bars } from 'dotquilt/animations/chart';
import type { TargetProvider } from 'dotquilt/chart';
import { BarChart } from 'echarts/charts';
import { GridComponent } from 'echarts/components';
import { type ECharts, init, use as register } from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { useLayoutEffect, useRef } from 'react';
import type { Month } from './months';

register([BarChart, GridComponent, CanvasRenderer]);

// The skeleton shows bars while it waits.
const animations = { idle: bars() };

export function EChartsBars({ data }: { data?: Month[] | undefined }) {
  const box = useRef<HTMLDivElement>(null);
  const chart = useRef<ECharts | null>(null);
  useLayoutEffect(() => {
    if (!box.current || !data) return;
    const instance = init(box.current);
    instance.setOption({
      animation: false,
      grid: { left: 40, right: 16, top: 16, bottom: 28 },
      xAxis: { type: 'category', data: data.map((row) => row.month) },
      yAxis: { type: 'value' },
      series: [
        {
          type: 'bar',
          barWidth: 32,
          color: '#0f766e',
          data: data.map((row) => row.revenue),
        },
      ],
    });
    chart.current = instance;
    // ECharts doesn't follow its box by itself.
    const resize = new ResizeObserver(() => instance.resize());
    resize.observe(box.current);
    return () => {
      resize.disconnect();
      instance.dispose();
      chart.current = null;
    };
  }, [data]);
  const target: TargetProvider = ({ height }) => {
    const instance = chart.current;
    if (!instance || !data) return null;
    const at = (index: number, value: number) =>
      instance.convertToPixel({ seriesIndex: 0 }, [index, value]) as number[];
    const baseline = at(0, 0)[1] ?? height;
    return {
      kind: 'bar',
      baseline,
      bars: data.map((row, i) => {
        const [x = 0, y = 0] = at(i, row.revenue);
        return { x: x - 16, y, width: 32, height: baseline - y };
      }),
    };
  };
  return (
    <LoadingRegion
      aria-label="ECharts bars"
      state={data ? 'ready' : 'pending'}
      placeholder={
        <ChartLoader
          variant="bar"
          animations={animations}
          targetProvider={target}
          style={{ height: 240 }}
        />
      }
    >
      {data && <div ref={box} style={{ height: 240 }} />}
    </LoadingRegion>
  );
}
