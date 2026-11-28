import { expect, it } from 'vitest';
import {
  defineFunction,
  deriveFunction,
  integrateFunction,
  latexFunction,
  polynomial,
  sampleFunction,
  functionOf,
} from './function-values';
import { compileFunction } from './calculus';
const evaluate = (value: unknown, x: number) => {
  const f = functionOf(value);
  return compileFunction(f.expression, f.constants)(x);
};

it('passes polynomial functions through derivative and integral into the same plotting contract', () => {
  const f = polynomial([0, 0, 1]);
  const d = deriveFunction(f),
    F = integrateFunction(f, 4);
  expect(evaluate(f, 3)).toBe(9);
  expect(evaluate(d, 3)).toBe(6);
  expect(evaluate(F, 3)).toBeCloseTo(13);
  for (const x of [-2, -1, 0, 1, 2])
    expect(evaluate(deriveFunction(F), x)).toBeCloseTo(evaluate(f, x));
  expect(sampleFunction(d, -2, 2, 5)).toEqual([
    [-2, -4],
    [-1, -2],
    [0, 0],
    [1, 2],
    [2, 4],
  ]);
  expect(JSON.parse(JSON.stringify(F))).toEqual(F);
});
it('keeps function-specific parameters attached through calculus and plotting', () => {
  const f = defineFunction('a*sin(x) + b', { a: 2, b: 3 });
  expect(evaluate(f, 0)).toBe(3);
  expect(evaluate(deriveFunction(f), 0)).toBe(2);
  expect(evaluate(deriveFunction(integrateFunction(f)), 0)).toBeCloseTo(3);
  expect(() => defineFunction('a*x')).toThrow('numeric a');
  expect(() => functionOf(5)).toThrow('Function definition');
  expect(() => deriveFunction(f, 0)).toThrow('order');
});
it('parses supported LaTeX as real functions rather than treating the text as a label', () => {
  for (const [latex, expected] of [
    ['\\frac{x^{3}}{3}', 8 / 3],
    ['f(x)=x^{2}+1', 5],
    ['\\sqrt{x}', Math.sqrt(2)],
    ['\\sin(x)', Math.sin(2)],
  ] as const)
    expect(evaluate(latexFunction(latex), 2)).toBeCloseTo(expected);
  expect(
    evaluate(deriveFunction(latexFunction('\\frac{x^{3}}{3}')), 2),
  ).toBeCloseTo(4);
  expect(evaluate(latexFunction('a\\cdot x^{2}', { a: 3 }), 2)).toBe(12);
  expect(() => latexFunction('\\unknown{x}')).toThrow('Unsupported LaTeX');
  expect(() => latexFunction('x+y=2')).toThrow('explicit function');
  expect(() => latexFunction('\\frac{x}{}')).toThrow();
});
