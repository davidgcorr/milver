// @vitest-environment jsdom
import { act, createElement, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Position, ReactFlowProvider } from '@xyflow/react';
import { expect, it, vi } from 'vitest';
import { FlowContext, FlowEdge } from './components/flow-edge';
import { orthogonalRoute } from './connections';
import type { FlowSettings } from './model';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const ends = { sourceX: 0, sourceY: 0, targetX: 200, targetY: 100, sourcePosition: Position.Right, targetPosition: Position.Left };
async function view(initial: FlowSettings = {}) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host), snapshot = vi.fn(), updates = vi.fn();
  let settings = initial;
  function View() {
    const [data, setData] = useState(initial);
    return createElement(ReactFlowProvider, null, createElement(FlowContext.Provider, {
      value: { snapshot, update: (id, patch, remember) => {
        updates(id, patch, remember);
        settings = { ...settings, ...patch };
        setData(settings);
      } },
    }, createElement('svg', null, createElement(FlowEdge, { id: 'wire', source: 'a', target: 'b', selected: false, ...ends, data } as any))));
  }
  await act(async () => root.render(createElement(View)));
  const wire = host.querySelector<SVGPathElement>('.flow-wire-hit')!;
  wire.setPointerCapture = vi.fn();
  wire.hasPointerCapture = () => true;
  wire.releasePointerCapture = vi.fn();
  return {
    host, wire, snapshot, updates, settings: () => settings,
    pointer: async (type: string, x: number, y: number, pointerId = 7) => {
      const event = new MouseEvent(type, { bubbles: true, button: 0, clientX: x, clientY: y });
      Object.defineProperty(event, 'pointerId', { value: pointerId });
      await act(async () => wire.dispatchEvent(event));
    },
    key: async (key: string, shiftKey = false) => { await act(async () => wire.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key, shiftKey }))); },
    doubleClick: async (x: number, y: number) => { await act(async () => wire.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, clientX: x, clientY: y }))); },
    dispose: async () => { await act(async () => root.unmount()); host.remove(); },
  };
}

it.each([
  ['vertical', { x: 100, y: 50 }, { x: 140, y: 70 }, 'x', 140],
  ['horizontal', { x: 50, y: 0 }, { x: 70, y: 40 }, 'y', 40],
] as const)('drags an unselected %s wire section directly, locking to its perpendicular axis', async (_, from, to, axis, value) => {
  const v = await view();
  try {
    expect(v.host.querySelector('.route-segment-grip,.route-point,.route-add')).toBeNull();
    await v.pointer('pointerdown', from.x, from.y);
    expect(v.snapshot).not.toHaveBeenCalled();
    await v.pointer('pointermove', to.x, to.y);
    await v.pointer('pointermove', to.x, to.y);
    expect(v.snapshot).toHaveBeenCalledTimes(1);
    expect(v.updates).toHaveBeenCalledWith('wire', expect.objectContaining({ routePoints: expect.any(Array) }), false);
    const route = orthogonalRoute(ends, v.settings());
    expect(route.some((point, i) => i > 0 && point[axis] === value && route[i - 1][axis] === value)).toBe(true);
    expect(route[0]).toEqual({ x: 0, y: 0 });
    expect(route.at(-1)).toEqual({ x: 200, y: 100 });
    await v.pointer('pointerup', to.x, to.y);
    expect(v.wire.releasePointerCapture).toHaveBeenCalledWith(7);
    const count = v.updates.mock.calls.length;
    await v.pointer('pointermove', to.x + 80, to.y + 80);
    expect(v.updates).toHaveBeenCalledTimes(count);
  } finally { await v.dispose(); }
});

it('keeps clicks and tiny pointer movements out of route history', async () => {
  const v = await view();
  try {
    await v.pointer('pointerdown', 100, 50);
    await v.pointer('pointermove', 101, 51);
    await v.pointer('pointerup', 101, 51);
    expect(v.snapshot).not.toHaveBeenCalled();
    expect(v.updates).not.toHaveBeenCalled();
  } finally { await v.dispose(); }
});

it('ignores dragging parallel to a straight section', async () => {
  const v = await view();
  try {
    await v.pointer('pointerdown', 50, 0);
    await v.pointer('pointermove', 80, 1);
    await v.pointer('pointerup', 80, 1);
    expect(v.updates).not.toHaveBeenCalled();
    expect(v.snapshot).not.toHaveBeenCalled();
  } finally { await v.dispose(); }
});

it.each(['pointercancel', 'Escape'])('restores the original route when cancelled with %s', async reason => {
  const original = { routePoints: [{ x: 100, y: 0 }, { x: 100, y: 100 }] };
  const v = await view(original);
  try {
    await v.pointer('pointerdown', 100, 50);
    await v.pointer('pointermove', 140, 50);
    expect(v.settings().routePoints).not.toEqual(original.routePoints);
    if (reason === 'Escape') await v.key('Escape');
    else await v.pointer(reason, 140, 50);
    expect(v.settings().routePoints).toEqual(original.routePoints);
    expect(v.wire.releasePointerCapture).toHaveBeenCalled();
  } finally { await v.dispose(); }
});

it('ignores other pointers and cleans up a gesture when the wire is removed', async () => {
  const v = await view();
  await v.pointer('pointerdown', 100, 50);
  await v.pointer('pointermove', 180, 50, 9);
  expect(v.updates).not.toHaveBeenCalled();
  await v.dispose();
  expect(v.wire.releasePointerCapture).toHaveBeenCalled();
  const event = new MouseEvent('pointermove', { bubbles: true, clientX: 160, clientY: 50 });
  Object.defineProperty(event, 'pointerId', { value: 7 });
  v.wire.dispatchEvent(event);
  expect(v.updates).not.toHaveBeenCalled();
});

it('reshapes curves directly, reuses nearby points, and edits them without visible handles', async () => {
  const v = await view({ route: 'bezier' });
  try {
    await v.pointer('pointerdown', 100, 50);
    await v.pointer('pointermove', 130, 80);
    await v.pointer('pointerup', 130, 80);
    expect(v.settings().points).toEqual([{ x: 130, y: 80 }]);
    await v.pointer('pointerdown', 130, 80);
    await v.pointer('pointermove', 140, 90);
    await v.pointer('pointerup', 140, 90);
    expect(v.settings().points).toEqual([{ x: 140, y: 90 }]);
    expect(v.host.querySelector('.route-add,.route-point')).toBeNull();
    await v.key('ArrowDown', true);
    expect(v.settings().points![0].y).toBe(91);
    await v.doubleClick(140, 91);
    expect(v.settings().points).toEqual([]);
    await v.doubleClick(100, 50);
    expect(v.settings().points).toEqual([{ x: 100, y: 50 }]);
  } finally { await v.dispose(); }
});

it('nudges the hovered wire section with the keyboard', async () => {
  const v = await view();
  try {
    await v.pointer('pointermove', 100, 50);
    expect(v.wire.style.cursor).toBe('ew-resize');
    await v.key('ArrowRight', true);
    expect(v.settings().routePoints?.some(point => point.x === 101)).toBe(true);
    await v.pointer('pointermove', 50, 0);
    expect(v.wire.style.cursor).toBe('ns-resize');
  } finally { await v.dispose(); }
});
