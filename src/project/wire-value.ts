import type { Signal } from '../runtime';

/** Plain JSON is wire data, not an object-inspector preview. Never invoke getters. */
export function isWireValue(value: unknown): value is Signal {
  let remaining = 12000;
  const seen = new Set<object>();
  function visit(item: unknown, depth: number): boolean {
    if (--remaining < 0 || depth > 12) return false;
    if (item === null || typeof item === 'boolean') return true;
    if (typeof item === 'string') return item.length <= 10000;
    if (typeof item === 'number') return !Number.isNaN(item);
    if (!item || typeof item !== 'object' || seen.has(item)) return false;
    if (
      !Array.isArray(item) &&
      Object.getPrototypeOf(item) !== Object.prototype
    )
      return false;
    seen.add(item);
    const descriptors = Object.getOwnPropertyDescriptors(item);
    const keys = Array.isArray(item)
      ? Array.from({ length: item.length }, (_, index) => String(index))
      : Object.keys(descriptors).filter((key) => descriptors[key].enumerable);
    const valid = keys.every(
      (key) =>
        !['__proto__', 'prototype', 'constructor'].includes(key) &&
        descriptors[key] &&
        'value' in descriptors[key] &&
        visit(descriptors[key].value, depth + 1),
    );
    seen.delete(item);
    return valid;
  }
  return visit(value, 0);
}
