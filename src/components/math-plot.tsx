import { useLayoutEffect, useRef } from "react";
import plotPackage, {
  Chart,
  type FunctionPlotDatum,
  type FunctionPlotDatumScope,
} from "function-plot";
import { compileFunction, type Point } from "../calculus";

// function-plot publishes CommonJS; normalize its default export in production bundles.
const functionPlot =
  typeof plotPackage === "function"
    ? plotPackage
    : (plotPackage as unknown as { default: typeof plotPackage }).default;

export type MathPlotTrace = {
  expression?: string;
  points?: Point[];
  constants?: Record<string, unknown>;
  label?: string;
  color?: string;
  shade?: boolean;
  scatter?: boolean;
};

const traceColors = [
  "#2563eb",
  "#ea580c",
  "#8b5cf6",
  "#059669",
  "#db2777",
  "#0891b2",
];

export type MathPlotProps = {
  traces?: MathPlotTrace[];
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
  traces,
  expression,
  points,
  domain,
  yDomain,
  marker,
  xLabel = "x",
  yLabel = "y",
  constants,
  shade = false,
  scatter = false,
  label = "Function plot",
}: MathPlotProps) {
  const host = useRef<HTMLDivElement>(null);
  const series =
    traces ??
    (expression || points?.length
      ? [{ expression, points, constants, shade, scatter }]
      : []);
  const signature = JSON.stringify({
    series,
    domain,
    yDomain,
    marker,
    xLabel,
    yLabel,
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
      const xs = series.flatMap(
        (trace) => trace.points?.map((point) => point[0]) ?? [],
      );
      const xDomain: [number, number] = domain
        ? [...domain]
        : xs.length
          ? [Math.min(...xs), Math.max(...xs)]
          : [-5, 5];
      if (xDomain[0] === xDomain[1]) {
        xDomain[0] -= 1;
        xDomain[1] += 1;
      }
      const compiled = series.map((trace) => ({
        ...trace,
        evaluate: trace.expression
          ? compileFunction(trace.expression, trace.constants)
          : undefined,
      }));
      // All traces share one scale, so their shapes can be compared directly.
      const values = compiled
        .flatMap((trace) =>
          trace.evaluate
            ? Array.from({ length: 101 }, (_, index) =>
                trace.evaluate!(
                  xDomain[0] + ((xDomain[1] - xDomain[0]) * index) / 100,
                ),
              )
            : (trace.points?.map((point) => point[1]) ?? []),
        )
        .filter(Number.isFinite);
      const low = Math.min(0, ...values),
        high = Math.max(0, ...values);
      const padding = (high - low || 2) * 0.12;
      const data: FunctionPlotDatum[] = compiled.flatMap((trace, index) => {
        const curve: FunctionPlotDatum = {
          ...(trace.evaluate
            ? {
                fn: ({ x }: FunctionPlotDatumScope) => trace.evaluate!(x),
                sampler: "builtIn",
                graphType: "polyline",
                nSamples: 500,
                range: xDomain,
              }
            : {
                points: trace.points ?? [],
                fnType: "points",
                graphType: trace.scatter ? "scatter" : "polyline",
              }),
          color: trace.color ?? traceColors[index % traceColors.length],
          attr: {
            "data-plot-trace": String(index),
            "aria-label": trace.label ?? `Trace ${index + 1}`,
          },
        };
        return trace.shade
          ? [
              {
                ...curve,
                closed: true,
                attr: {
                  opacity: 0.18,
                  "aria-label": "Signed area under curve",
                },
              },
              curve,
            ]
          : [curve];
      });
      if (marker)
        data.push({
          points: [marker],
          fnType: "points",
          graphType: "scatter",
          color: "#f97316",
          attr: {
            r: 4,
            opacity: 1,
            "data-live-point": "true",
            "aria-label": "Live signal point",
          },
        });
      chart = functionPlot({
        target,
        width,
        height,
        grid: true,
        xAxis: { domain: xDomain, label: xLabel },
        yAxis: {
          domain:
            yDomain ??
            (values.length ? [low - padding, high + padding] : [-5, 5]),
          label: yLabel,
        },
        data,
        tip: { xLine: true, yLine: true },
      });
      // Keep labels legible inside small blocks, including after zooming.
      chart.meta.xAxis?.ticks(Math.max(2, Math.floor((width - 80) / 55)));
      chart.meta.yAxis?.ticks(Math.max(2, Math.floor((height - 50) / 35)));
      chart.draw();
      target.querySelector("svg")?.setAttribute("role", "img");
      target.querySelector("svg")?.setAttribute("aria-label", label);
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
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {series.length > 1 && (
        <div
          aria-label="Plot traces"
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "4px 12px",
            padding: "4px 8px",
            fontSize: 10,
          }}
        >
          {series.map((trace, index) => (
            <span
              key={index}
              style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: 14,
                  height: 2,
                  background:
                    trace.color ?? traceColors[index % traceColors.length],
                }}
              />
              {trace.label ?? `Trace ${index + 1}`}
            </span>
          ))}
        </div>
      )}
      <div
        ref={host}
        className="math-plot"
        style={{ width: "100%", flex: 1, minHeight: 110 }}
      />
    </div>
  );
}
