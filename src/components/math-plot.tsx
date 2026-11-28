import { useLayoutEffect, useRef } from 'react';
import plotPackage, { Chart, type FunctionPlotDatum } from 'function-plot';
import { compileFunction, type Point } from '../calculus';

// function-plot publishes CommonJS; normalize its default export in production bundles.
const functionPlot =
  typeof plotPackage === 'function'
    ? plotPackage
    : (plotPackage as unknown as { default: typeof plotPackage }).default;

export type MathPlotProps = {
  expression?: string;
  points?: Point[];
  domain?: [number, number];
  yDomain?: [number, number];
  marker?: Point;
  xLabel?: string;
  yLabel?: string;
  constants?: Record<string, unknown>;
  shade?: boolean;
  scatter?: boolean;
  label?: string;
};

/** The plotting library owns axes, ticks, clipping, pointer tips, and zoom. */
export function MathPlot({
  expression,
  points,
  domain,
  yDomain,
  marker,
  xLabel = 'x',
  yLabel = 'y',
  constants,
  shade = false,
  scatter = false,
  label = 'Function plot',
}: MathPlotProps) {
  const host = useRef<HTMLDivElement>(null);
  const signature = JSON.stringify({
    expression,
    points,
    domain,
    yDomain,
    marker,
    xLabel,
    yLabel,
    constants,
    shade,
    scatter,
  });
  useLayoutEffect(() => {
    const target = host.current;
    if (!target) return;
    let chart: Chart | undefined;
    const draw = () => {
      if (chart) {
        chart.removeAllListeners();
        delete Chart.cache[chart.options.id!];
      }
      target.replaceChildren();
      const width = Math.max(180, target.clientWidth || 320);
      const height = Math.max(110, target.clientHeight || 180);
      const xs = points?.map((point) => point[0]) ?? [];
      const xDomain: [number, number] = domain
        ? [...domain]
        : xs.length
          ? [Math.min(...xs), Math.max(...xs)]
          : [-5, 5];
      if (xDomain[0] === xDomain[1]) {
        xDomain[0] -= 1;
        xDomain[1] += 1;
      }
      let values = points?.map((point) => point[1]) ?? [];
      const f = expression ? compileFunction(expression, constants) : undefined;
      if (f)
        values = Array.from({ length: 101 }, (_, index) =>
          f(xDomain[0] + ((xDomain[1] - xDomain[0]) * index) / 100),
        ).filter(Number.isFinite);
      const low = Math.min(0, ...values),
        high = Math.max(0, ...values);
      const padding = (high - low || 2) * 0.12;
      const curve: FunctionPlotDatum = f
        ? {
            fn: ({ x }) => f(x),
            sampler: 'builtIn',
            graphType: 'polyline',
            nSamples: 500,
            range: xDomain,
          }
        : {
            points: points ?? [],
            fnType: 'points',
            graphType: scatter ? 'scatter' : 'polyline',
          };
      const data: FunctionPlotDatum[] = shade
        ? [
            {
              ...curve,
              closed: true,
              attr: { opacity: 0.18, 'aria-label': 'Signed area under curve' },
            },
            curve,
          ]
        : [curve];
      if (marker)
        data.push({
          points: [marker],
          fnType: 'points',
          graphType: 'scatter',
          color: '#f97316',
          attr: {
            r: 4,
            opacity: 1,
            'data-live-point': 'true',
            'aria-label': 'Live signal point',
          },
        });
      chart = functionPlot({
        target,
        width,
        height,
        grid: true,
        xAxis: { domain: xDomain, label: xLabel },
        yAxis: {
          domain: yDomain ?? [low - padding, high + padding],
          label: yLabel,
        },
        data,
        tip: { xLine: true, yLine: true },
      });
      // Keep labels legible inside small blocks, including after zooming.
      chart.meta.xAxis?.ticks(Math.max(2, Math.floor((width - 80) / 55)));
      chart.meta.yAxis?.ticks(Math.max(2, Math.floor((height - 50) / 35)));
      chart.draw();
      target.querySelector('svg')?.setAttribute('role', 'img');
      target.querySelector('svg')?.setAttribute('aria-label', label);
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(target);
    return () => {
      observer.disconnect();
      if (chart) {
        chart.removeAllListeners();
        delete Chart.cache[chart.options.id!];
      }
      target.replaceChildren();
    };
  }, [signature, label]);
  return (
    <div
      ref={host}
      className="math-plot"
      style={{ width: '100%', height: '100%', minHeight: 110 }}
    />
  );
}
