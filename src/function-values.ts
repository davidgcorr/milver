import nerdamerPackage from 'nerdamer';
import { parse, simplify, derivative } from 'mathjs';
import { compileFunction, sample, area } from './calculus';

const nerdamer =
  typeof nerdamerPackage === 'function'
    ? nerdamerPackage
    : (nerdamerPackage as unknown as { default: typeof nerdamerPackage })
        .default;

/** A JSON function definition travels on wires; coefficients stay with the function. */
export type FunctionValue = {
  kind: 'function';
  variable: 'x';
  expression: string;
  constants: Record<string, number>;
};
export function defineFunction(
  source: string,
  parameters: Record<string, unknown> = {},
): FunctionValue {
  if (typeof source !== 'string' || !source.trim() || source.length > 2000)
    throw new Error('Enter a function such as x^2 or sin(x).');
  const constants = Object.fromEntries(
    Object.entries(parameters).filter(
      ([key, value]) =>
        key !== 'x' &&
        /^[A-Za-z][A-Za-z0-9_]*$/.test(key) &&
        typeof value === 'number' &&
        Number.isFinite(value),
    ),
  ) as Record<string, number>;
  const node = parse(source);
  let count = 0;
  node.traverse((child, path) => {
    if (
      ++count > 300 ||
      ![
        'OperatorNode',
        'ConstantNode',
        'SymbolNode',
        'FunctionNode',
        'ParenthesisNode',
      ].includes(child.type)
    )
      throw new Error(
        'Use a scalar expression, without assignments, arrays, or indexing.',
      );
    if (child.type === 'SymbolNode' && path !== 'fn') {
      const name = (child as unknown as { name: string }).name;
      if (!['x', 'pi', 'e'].includes(name) && !Object.hasOwn(constants, name))
        throw new Error(
          `Unknown symbol ${name}. Add a numeric ${name} field in the function's Properties.`,
        );
    }
  });
  const expression = simplify(node).toString();
  // Compile without evaluating at a particular x; valid functions can have restricted domains.
  compileFunction(expression, constants);
  return { kind: 'function', variable: 'x', expression, constants };
}
export function functionOf(value: unknown): FunctionValue {
  if (typeof value === 'string') return defineFunction(value);
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error(
      'Connect a Function definition, Polynomial, or LaTeX function block.',
    );
  const definition = value as FunctionValue;
  if (
    definition.kind !== 'function' ||
    definition.variable !== 'x' ||
    !definition.constants ||
    typeof definition.constants !== 'object' ||
    Array.isArray(definition.constants) ||
    !Object.values(definition.constants).every(
      (value) => typeof value === 'number' && Number.isFinite(value),
    )
  )
    throw new Error(
      'Expected a portable function definition with finite constants.',
    );
  return defineFunction(definition.expression, definition.constants);
}
export function polynomial(coefficients: unknown): FunctionValue {
  if (
    !Array.isArray(coefficients) ||
    !coefficients.length ||
    coefficients.length > 33 ||
    !coefficients.every(Number.isFinite)
  )
    throw new Error('Use 1–33 finite coefficients: [c0, c1, c2, ...].');
  return defineFunction(
    coefficients
      .map((coefficient, power) => `(${coefficient})*x^${power}`)
      .join(' + '),
  );
}
export function deriveFunction(value: unknown, order = 1): FunctionValue {
  if (!Number.isInteger(order) || order < 1 || order > 4)
    throw new Error('Derivative order must be 1–4.');
  const original = functionOf(value);
  let expression = original.expression;
  for (let index = 0; index < order; index++)
    expression = derivative(expression, 'x').toString();
  return defineFunction(expression, original.constants);
}
export function integrateFunction(value: unknown, constant = 0): FunctionValue {
  if (!Number.isFinite(constant))
    throw new Error('The integration constant must be finite.');
  const original = functionOf(value);
  const result = nerdamer.integrate(original.expression, 'x').toString();
  if (/\bintegrate\s*\(/.test(result))
    throw new Error(
      'No symbolic antiderivative was found. Try a simpler function or use Definite integral.',
    );
  return defineFunction(`(${result}) + (${constant})`, original.constants);
}
export function sampleFunction(
  value: unknown,
  min: number,
  max: number,
  samples: number,
) {
  const definition = functionOf(value);
  return sample(definition.expression, min, max, samples, definition.constants);
}
export function definiteIntegral(
  value: unknown,
  min: number,
  max: number,
  samples: number,
) {
  const points = sampleFunction(value, min, max, samples);
  return { output1: area(points), output2: points };
}
export function latexFunction(
  source: unknown,
  parameters: Record<string, unknown> = {},
): FunctionValue {
  if (typeof source !== 'string' || !source.trim() || source.length > 2000)
    throw new Error('Connect a LaTeX string, for example \\frac{x^2+1}{2}.');
  let latex = source
    .trim()
    .replace(/^\$\$?|\$\$?$/g, '')
    .replace(/^\\\(|\\\)$/g, '')
    .replace(/^\\\[|\\\]$/g, '');
  latex = latex.replace(/^\s*(?:f\s*\(\s*x\s*\)|y)\s*=\s*/, '');
  if (latex.includes('='))
    throw new Error(
      'Use an explicit function f(x) = expression, rather than an implicit equation.',
    );
  const supported = new Set([
    'frac',
    'dfrac',
    'tfrac',
    'sqrt',
    'sin',
    'cos',
    'tan',
    'cot',
    'sec',
    'csc',
    'arcsin',
    'arccos',
    'arctan',
    'sinh',
    'cosh',
    'tanh',
    'ln',
    'log',
    'exp',
    'left',
    'right',
    'cdot',
    'times',
    'pi',
  ]);
  for (const macro of latex.matchAll(/\\([A-Za-z]+)/g))
    if (!supported.has(macro[1]))
      throw new Error(
        `Unsupported LaTeX command \\${macro[1]}. Use fractions, roots, powers, or elementary functions.`,
      );
  latex = latex
    .replace(/\\(?:dfrac|tfrac)/g, '\\frac')
    .replace(/\\[,;! ]/g, '');
  try {
    return defineFunction(
      nerdamer.convertFromLaTeX(latex).toString(),
      parameters,
    );
  } catch (error) {
    throw new Error(
      `Cannot convert this LaTeX to a scalar function: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}
export function functionTex(value: unknown, name = 'f(x)') {
  const definition = functionOf(value);
  return name + ' = ' + parse(definition.expression).toTex();
}
