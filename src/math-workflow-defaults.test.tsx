// @vitest-environment jsdom
import { act } from 'react';
import { expect, it, vi } from 'vitest';
import * as ui from './sandbox-ui';
import { functionRecipes } from './function-recipes';
import { algebraRecipes } from './algebra-recipes';
import { makeJsNode } from './js-recipes';
import { buildBlockModule } from './block-code';
import { sandbox } from './test-utils/module-sandbox';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
it('runs and renders every function and matrix block with working defaults', async () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  try {
    for (const id of Object.keys({ ...functionRecipes, ...algebraRecipes })) {
      const node = makeJsNode(id, { x: 0, y: 0 });
      const element = document.createElement('div');
      document.body.append(element);
      const runtime = await sandbox(
        buildBlockModule(node.data.module!, node.data.render!),
        [],
        {},
        { ports: node.data.ports, element, ui },
      );
      try {
        await runtime.send(node.data.value, {}, node.data);
        expect(
          runtime.messages.filter((message) => message.type === 'mask-error'),
          id,
        ).toEqual([]);
        expect(
          runtime.messages.some((message) => message.type === 'mask-output'),
          id,
        ).toBe(true);
        expect(element.childElementCount, id).toBeGreaterThan(0);
      } finally {
        await act(async () => runtime.dispose());
        element.remove();
      }
    }
  } finally {
    vi.unstubAllGlobals();
  }
});
