// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { MatrixScene } from './components/matrix-scene';
import { transformation } from './linear-algebra';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
it('scrubs, plays, rotates, and cleans up a 3D matrix visualization', async () => {
  const callbacks = new Map<number, FrameRequestCallback>();
  let id = 0;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callbacks.set(++id, callback);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => callbacks.delete(id));
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const scene = transformation(
    [
      [1, 1, 0],
      [0, 1, 0],
      [0, 0, 2],
    ],
    3,
  );
  const shape = () =>
    host
      .querySelector('[data-testid="transformed-shape"] polygon')!
      .getAttribute('points');
  try {
    await act(async () =>
      root.render(
        createElement(MatrixScene, {
          transformation: scene,
          progress: 1,
          duration: 1000,
        }),
      ),
    );
    const complete = shape();
    const range = host.querySelector<HTMLInputElement>(
      '[aria-label="Transformation progress"]',
    )!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
      )!.set!.call(range, '0');
      range.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(shape()).not.toBe(complete);
    expect(host.querySelector('output')!.textContent).toBe('0%');
    await act(async () =>
      host
        .querySelector<HTMLButtonElement>(
          '[aria-label="Play matrix transformation"]',
        )!
        .click(),
    );
    const tick = async (time: number) =>
      act(async () => {
        const list = [...callbacks.values()];
        callbacks.clear();
        for (const callback of list) callback(time);
      });
    await tick(0);
    await tick(500);
    expect(host.querySelector('output')!.textContent).toBe('50%');
    await tick(1000);
    expect(shape()).toBe(complete);
    expect(host.querySelector('output')!.textContent).toBe('100%');
    const svg = host.querySelector('svg')!;
    await act(async () => {
      svg.dispatchEvent(
        new MouseEvent('pointerdown', {
          bubbles: true,
          clientX: 10,
          clientY: 10,
        }),
      );
      svg.dispatchEvent(
        new MouseEvent('pointermove', {
          bubbles: true,
          clientX: 60,
          clientY: 30,
        }),
      );
      svg.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    });
    expect(shape()).not.toBe(complete);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
  expect(callbacks.size).toBe(0);
});
