import * as mathjs from "mathjs";

export const math = mathjs;
export type Point = [number, number];

/** Parse scalar expressions rather than evaluating JavaScript strings. */
function expression(source: string) {
  if (typeof source !== "string" || !source.trim() || source.length > 2000)
    throw new Error("Enter a function such as sin(x) or x^2 + 2*x.");
  const node = mathjs.parse(source);
  let count = 0;
  node.traverse((child) => {
    if (
      ++count > 300 ||
      ![
        "OperatorNode",
        "ConstantNode",
        "SymbolNode",
        "FunctionNode",
        "ParenthesisNode",
      ].includes(child.type)
    ) {
      throw new Error(
        "Use a scalar math expression without assignments, objects, or indexing.",
      );
    }
  });
  return node;
}
export function compileFunction(
  source: string,
  constants: Record<string, unknown> = {},
) {
  const compiled = expression(source).compile();
  const scope = new Map(
    Object.entries(constants).filter(
      ([, value]) => typeof value === "number" && Number.isFinite(value),
    ),
  );
  return (x: number): number => {
    scope.set("x", x);
    const result = compiled.evaluate(scope);
    return typeof result === "number" ? result : NaN;
  };
}
export function differentiate(source: string) {
  return mathjs.derivative(expression(source), "x").toString();
}
export function sample(
  source: string,
  min: number,
  max: number,
  samples: number,
  constants: Record<string, unknown> = {},
): Point[] {
  if (
    !Number.isFinite(min) ||
    !Number.isFinite(max) ||
    min >= max ||
    !Number.isInteger(samples) ||
    samples < 2 ||
    samples > 1000
  )
    throw new Error("Use finite min < max and 2–1000 samples.");
  const f = compileFunction(source, constants);
  return Array.from({ length: samples }, (_, index) => {
    const x = min + ((max - min) * index) / (samples - 1);
    const y = f(x);
    if (!Number.isFinite(y))
      throw new Error(
        "The function must be finite across the sampling interval. Change the bounds to avoid a discontinuity.",
      );
    return [x, y];
  });
}
export function area(points: Point[]) {
  return points.slice(1).reduce((sum, [x, y], index) => {
    const [previousX, previousY] = points[index];
    return sum + ((previousY + y) * (x - previousX)) / 2;
  }, 0);
}
export const calculus = { compileFunction, differentiate, sample, area };
