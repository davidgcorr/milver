// @vitest-environment jsdom
import { act } from 'react';
import { expect, it, vi } from 'vitest';
import * as ui from './sandbox-ui';
import { operationSymbols } from './operator-presentation';
import { makeJsNode } from './js-recipes';
import { numericRender } from './operator-recipes';
import { functionRecipes } from './function-recipes';
import { buildBlockModule } from './block-code';
import { parseDiagram, serializeDiagram } from './model';
import { sandbox } from './test-utils/module-sandbox';
import mathSource from './generated/block-math.js?raw';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

it('renders operation symbols across the catalog while keeping computed outputs available', async () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  try {
    for (const [name, definition] of Object.entries(operationSymbols)) {
      const node = makeJsNode(name, { x: 0, y: 0 });
      const host = document.createElement('div');
      document.body.append(host);
      const runtime = await sandbox(
        buildBlockModule(node.data.module!, node.data.render!),
        [{ specifier: 'math', source: mathSource }],
        {},
        { ports: node.data.ports, element: host, ui },
      );
      try {
        await runtime.send(node.data.value, {}, node.data);
        expect(
          runtime.messages.filter((message) => message.type === 'mask-error'),
          name,
        ).toEqual([]);
        expect(
          host
            .querySelector('[data-block-symbol]')
            ?.getAttribute('data-block-symbol'),
          name,
        ).toBe(definition.symbol);
        expect(host.querySelector('svg.function-plot'), name).toBeNull();
        expect(host.textContent, name).not.toContain('f(x) =');
        expect(
          runtime.messages.some((message) => message.type === 'mask-output'),
          name,
        ).toBe(true);
      } finally {
        await act(async () => runtime.dispose());
        host.remove();
      }
    }
  } finally {
    vi.unstubAllGlobals();
  }
});
it('shows expressions only in their viewer, forwards them unchanged, and retains function constants', async () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const node = makeJsNode('ExpressionView', { x: 0, y: 0 });
  node.data.parameters!.name = "f'(x)";
  const definition = ui.calculus.defineFunction('a*x^2', { a: 2 });
  const host = document.createElement('div');
  document.body.append(host);
  const runtime = await sandbox(
    buildBlockModule(node.data.module!, node.data.render!),
    [],
    {},
    { ports: node.data.ports, element: host, ui },
  );
  try {
    await runtime.send('', { 'in-0': definition }, node.data);
    expect(
      runtime.messages
        .filter((message) => message.type === 'mask-output')
        .at(-1).value,
    ).toEqual(definition);
    expect(host.querySelector('math')).not.toBeNull();
    expect(host.textContent).toContain('a');
    expect(host.textContent).toContain('2');
    expect(host.querySelector('[data-block-symbol]')).toBeNull();
    await runtime.send(
      '',
      {
        'in-0': [
          [1, 2],
          [3, 4],
        ],
      },
      node.data,
    );
    expect(host.textContent).toContain('3');
    expect(
      runtime.messages.filter((message) => message.type === 'mask-error'),
    ).toEqual([]);
  } finally {
    await act(async () => runtime.dispose());
    host.remove();
    vi.unstubAllGlobals();
  }
});
it('upgrades only known prepared renders in saved graphs and preserves custom render code', () => {
  for (const [id, oldRender] of [
    ['SymbolicDerivative', functionRecipes.SymbolicDerivative.render!],
    ['MatMul', numericRender],
  ]) {
    const node = makeJsNode(id, { x: 0, y: 0 });
    node.data.render = oldRender;
    const project = {
      version: 1 as const,
      name: 'Saved graph',
      nodes: [node],
      edges: [],
      viewport: { x: 0, y: 0, zoom: 1 },
    };
    const restored = parseDiagram(serializeDiagram(project));
    expect(restored.nodes[0].data.render).toContain('data-block-symbol');
    expect(restored.nodes[0].data.module).toBe(node.data.module);
    node.data.render =
      'function render() { return <strong>My custom view</strong>; }';
    expect(parseDiagram(serializeDiagram(project)).nodes[0].data.render).toBe(
      node.data.render,
    );
  }
});
it('renders the polynomial definition as an expression and updates it from Properties',async()=>{
  vi.stubGlobal('ResizeObserver',class{observe(){}unobserve(){}disconnect(){}});
  const node=makeJsNode('PolynomialFunction',{x:0,y:0});
  const host=document.createElement('div');document.body.append(host);
  const runtime=await sandbox(buildBlockModule(node.data.module!,node.data.render!),[],{},{ports:node.data.ports,element:host,ui});
  try{
    await runtime.send('',{},node.data);
    expect(host.querySelector('[data-polynomial-expression] math')).not.toBeNull();
    expect(host.querySelector('[data-block-symbol]')).toBeNull();
    expect(host.textContent).toContain('2');
    await runtime.send('',{},{...node.data,parameters:{coefficients:[1,2,3]}});
    expect(host.textContent).toContain('3');
    const result=runtime.messages.filter(message=>message.type==='mask-output').at(-1).value;
    expect(ui.calculus.sampleFunction(result,0,1,2).at(-1)).toEqual([1,6]);
    expect(runtime.messages.filter(message=>message.type==='mask-error')).toEqual([]);
  }finally{await act(async()=>runtime.dispose());host.remove();vi.unstubAllGlobals();}
});
