// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { createElement } from "react";
import { MathPlot } from "./components/math-plot";
import { makeJsNode } from "./js-recipes";
import { buildBlockModule } from "./block-code";
import { sandbox } from "./test-utils/module-sandbox";
import * as ui from "./sandbox-ui";
import mathSource from "./generated/block-math.js?raw";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
beforeEach(() =>
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  ),
);
afterEach(() => vi.unstubAllGlobals());

it("starts with empty axes, plots added inputs once each, and clears disconnected traces", async () => {
  const node = makeJsNode("FunctionPlot", { x: 0, y: 0 }, "plot");
  node.data.ports.push({
    id: "custom-input",
    name: "Derivative",
    variable: "slope",
    type: "input",
    side: "left",
  });
  const input = node.data.ports.find((p) => p.type === "input")!;
  input.name = "Original";
  const host = document.createElement("div");
  document.body.append(host);
  const runtime = await sandbox(
    buildBlockModule(node.data.module!, node.data.render!),
    [{ specifier: "math", source: mathSource }],
    {},
    { ports: node.data.ports, element: host, ui },
  );
  const output = () =>
    runtime.messages.filter((m) => m.type === "mask-output").at(-1)?.value;
  const errors = () => runtime.messages.filter((m) => m.type === "mask-error");
  try {
    await runtime.send("", {}, node.data);
    expect(errors()).toEqual([]);
    expect(output()).toEqual([]);
    expect(host.querySelector(".x.axis")).not.toBeNull();
    expect(host.querySelector(".y.axis")).not.toBeNull();
    expect(host.querySelectorAll("[data-plot-trace]")).toHaveLength(0);

    await runtime.send(
      "",
      { [input.id]: "x^2", "custom-input": "2*x" },
      node.data,
    );
    expect(errors()).toEqual([]);
    expect(output()).toHaveLength(2);
    expect(output()[0].at(-1)).toEqual([3, 9]);
    expect(output()[1].at(-1)).toEqual([3, 6]);
    expect(host.querySelector('[aria-label="Plot traces"]')?.textContent).toBe(
      "OriginalDerivative",
    );
    const originalColor = host
      .querySelector('[aria-label="Original"]')
      ?.getAttribute("stroke");
    const derivativeColor = host
      .querySelector('[aria-label="Derivative"]')
      ?.getAttribute("stroke");
    expect(originalColor).toBeTruthy();
    expect(derivativeColor).toBeTruthy();
    expect(originalColor).not.toBe(derivativeColor);

    await runtime.send("", { "custom-input": "2*x" }, node.data);
    expect(output().at(-1)).toEqual([3, 6]);
    expect(host.querySelector('[aria-label="Original"]')).toBeNull();
    expect(
      host.querySelector('[aria-label="Derivative"]')?.getAttribute("stroke"),
    ).toBe(derivativeColor);
    await runtime.send("", {}, node.data);
    expect(output()).toEqual([]);
    expect(host.querySelectorAll("[data-plot-trace]")).toHaveLength(0);
    expect(errors()).toEqual([]);
  } finally {
    await act(async () => runtime.dispose());
    host.remove();
  }
});

it("uses shared axes for expressions and point traces and keeps the empty y range useful", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () =>
      root.render(
        createElement(MathPlot, {
          traces: [
            { expression: "a*x", constants: { a: 10 }, label: "Function" },
            {
              points: [
                [-5, -30],
                [5, -50],
              ],
              label: "Samples",
            },
          ],
        }),
      ),
    );
    const ticks = [...host.querySelectorAll(".y.axis .tick text")].map((n) =>
      Number(n.textContent?.replace("−", "-")),
    );
    expect(Math.min(...ticks)).toBeLessThanOrEqual(-50);
    expect(Math.max(...ticks)).toBeGreaterThanOrEqual(50);
    await act(async () => root.render(createElement(MathPlot, { traces: [] })));
    expect(host.querySelectorAll("[data-plot-trace]")).toHaveLength(0);
    expect(host.querySelectorAll(".y.axis .tick").length).toBeGreaterThan(1);
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
