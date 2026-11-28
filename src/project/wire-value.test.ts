import { expect, it, vi } from 'vitest';
import { isWireValue } from './wire-value';
it('preserves plain JSON function data without invoking accessors or accepting class instances', () => {
  expect(
    isWireValue({
      kind: 'function',
      variable: 'x',
      expression: 'x^2',
      constants: { a: 2 },
    }),
  ).toBe(true);
  const getter = vi.fn(() => 2);
  const accessor = {};
  Object.defineProperty(accessor, 'value', { get: getter, enumerable: true });
  expect(isWireValue(accessor)).toBe(false);
  expect(getter).not.toHaveBeenCalled();
  expect(
    isWireValue(
      new (class Model {
        weight = 2;
      })(),
    ),
  ).toBe(false);
  const cyclic: any = {};
  cyclic.self = cyclic;
  expect(isWireValue(cyclic)).toBe(false);
  expect(isWireValue({ bad: NaN })).toBe(false);
});
