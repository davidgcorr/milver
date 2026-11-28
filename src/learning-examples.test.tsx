// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as ui from './sandbox-ui';
import { learningExamples } from './learning-examples';
import { examplesForMode } from './example-projects';
import { parseDiagram, serializeDiagram, type Diagram } from './model';
import { sandbox } from './test-utils/module-sandbox';
import { buildBlockModule } from './block-code';
import mathSource from './generated/block-math.js?raw';
import { liveConfig } from './export/live-config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
beforeEach(()=>vi.stubGlobal('ResizeObserver',class{observe(){}unobserve(){}disconnect(){}}));
afterEach(()=>vi.unstubAllGlobals());
async function execute(project:Diagram,overrides:Record<string,string>={}) {
  const values:Record<string,Record<string,any>>={},views:Record<string,HTMLElement>={};
  const runtimes:Awaited<ReturnType<typeof sandbox>>[]=[];
  const pending=new Set(project.nodes);
  try {
    while(pending.size){
      const node=[...pending].find(node=>project.edges.filter(edge=>edge.target===node.id).every(edge=>values[edge.source]));
      if(!node)throw new Error('Example has cyclic or missing connections.');
      const inputs=Object.fromEntries(project.edges.filter(edge=>edge.target===node.id).map(edge=>[edge.targetHandle,values[edge.source][edge.sourceHandle!]]));
      const element=document.createElement('div');document.body.append(element);views[node.id]=element;
      const runtime=await sandbox(buildBlockModule(node.data.module!,node.data.render!),[{specifier:'math',source:mathSource}],{}, {ports:node.data.ports,element,ui});
      runtimes.push(runtime);
      await runtime.send(overrides[node.id] ?? node.data.value,inputs,node.data);
      expect(runtime.messages.filter(m=>m.type==='mask-error'),`${project.name}/${node.id}`).toEqual([]);
      values[node.id]=Object.fromEntries(runtime.messages.filter(m=>m.type==='mask-output').map(m=>[m.port,m.value]));
      pending.delete(node);
    }
    return {values,views,dispose:async()=>{for(const runtime of runtimes)await act(async()=>runtime.dispose());for(const view of Object.values(views))view.remove();}};
  } catch(error){for(const runtime of runtimes)await act(async()=>runtime.dispose());for(const view of Object.values(views))view.remove();throw error;}
}
for(const example of learningExamples)it(`runs and renders connected lesson: ${example.project.name}`,async()=>{
  const project=parseDiagram(serializeDiagram(example.project));
  expect(project).toEqual(example.project);
  const run=await execute(project);
  try {
    const v=run.values;
    if(example.id==='math-curves'){
      expect(v.polynomial['out-0'].expression).toBe('x ^ 2');
      expect(v.derivative['out-0'].expression).toBe('2 * x');
      expect(run.views.derivative.querySelector('[data-block-symbol="d/dx"]')).not.toBeNull();
      expect(run.views['result-expression'].textContent).toContain('2');
      expect(v['result-expression']['out-0']).toEqual(v.derivative['out-0']);
      expect(v['original-plot']['out-0'].at(-1)).toEqual([3,9]);
      expect(v['derivative-plot']['out-0'].at(-1)).toEqual([3,6]);
      expect(project.nodes.find(node=>node.id==='polynomial')!.data.ports.filter(port=>port.type==='input')).toEqual([]);
    }else if(example.id==='math-area'){
      const integral=ui.calculus.functionOf(v.integral['out-0']);
      expect(ui.calculus.compileFunction(integral.expression,integral.constants)(1)).toBeCloseTo(1/3);
      expect(v['integral-plot']['out-0'].at(-1)[1]).toBeCloseTo(9);
    }else if(example.id==='math-sine'){
      expect(v.definition['out-0'].constants).toEqual({a:2});
      expect(v.derivative['out-0'].constants).toEqual({a:2});
      expect(v['derivative-plot']['out-0'][100][1]).toBeCloseTo(2);
    }else if(example.id==='math-symbolic'){
      expect(v.definition['out-0'].expression).toBe('x ^ 3 / 3');
      expect(v.derivative['out-0'].expression).toBe('x ^ 2');
      expect(run.views['original-plot'].querySelector('.function-plot')).not.toBeNull();
    }else if(example.id==='math-definite'){
      expect(v.integral['out-0']).toBeCloseTo(1/3,4);
      expect(run.views['area-plot'].querySelector('[aria-label="Signed area under curve"]')).not.toBeNull();
    }else if(example.id==='algebra-2d'){
      expect(v.product['out-0']).toEqual([[1,-1],[1,0]]);
      expect(v['view-product']['out-0'].determinant).toBe(1);
      expect(run.views['view-product'].querySelector('[aria-label="2D matrix transformation"]')).not.toBeNull();
    }else if(example.id==='algebra-3d'){
      expect(v.product['out-0']).toEqual([[0.5,-1,0],[1,0,0],[0,0,1.5]]);
      expect(v['view-product']['out-0'].determinant).toBe(1.5);
      expect(run.views['view-product'].querySelector('[aria-label="3D matrix transformation"]')).not.toBeNull();
    }else if(example.id==='ml-neuron'){
      expect(v.input['out-0']).toBe(-1);expect(v.weight['out-0']).toBe(-2);expect(v.activation['out-0']).toBe(0);
      expect(v['before-plot']['out-0']).toEqual([-2,-2]);expect(v['after-plot']['out-0']).toEqual([-2,0]);
      expect(run.views['before-plot'].querySelector('[aria-label="Before ReLU"]')).not.toBeNull();
      expect(run.views['after-plot'].querySelector('[aria-label="After ReLU"]')).not.toBeNull();
      const before=run.views['before-plot'].querySelector('[data-live-point]')!;
      const after=run.views['after-plot'].querySelector('[data-live-point]')!;
      expect(Number(before.getAttribute('cy'))).toBeGreaterThan(Number(after.getAttribute('cy')));
    }else if(example.id==='ml-classifier'){
      const probabilities=v.probabilities['out-0'];
      expect(probabilities[0][0]).toBeCloseTo(0.017986,5);expect(probabilities[1][0]).toBe(0.5);
      expect(probabilities[2][0]).toBeCloseTo(0.982014,5);expect(v.loss['out-0']).toBeGreaterThan(0);
    }else if(example.id==='ml-regression'){
      const model=v.train['out-0'];expect(model.weight).toBeCloseTo(2,4);expect(model.bias).toBeCloseTo(1,4);expect(model.loss).toBeLessThan(1e-8);
      const losses=v.train['out-2'];expect(losses).toHaveLength(101);expect(losses.every((loss:number,i:number)=>i===0 || loss<=losses[i-1])).toBe(true);
      expect(run.views.loss.querySelector('[aria-label="Line graph"]')).not.toBeNull();
    }
    const exported=await liveConfig(project,[{index:0,path:[],title:project.name,parent:null,canvas:project}]);
    expect(exported!.config.blocks).toHaveLength(project.nodes.length);
  } finally {await run.dispose();}
});
it('supports changing inputs and makes the examples progress from simple graphs to larger models',async()=>{
  const neuron=learningExamples.find(example=>example.id==='ml-neuron')!;
  const run=await execute(neuron.project,{input:'{"min":-3,"max":3,"step":0.1,"initial":1}'});
  try{expect(run.values.activation['out-0']).toBe(2);
    expect(run.values['before-plot']['out-0']).toEqual([2,2]);expect(run.values['after-plot']['out-0']).toEqual([2,2]);
    const marker=(id:string)=>{const point=run.views[id].querySelector('[data-live-point]')!;return [point.getAttribute('cx'),point.getAttribute('cy')];};
    expect(marker('before-plot')).toEqual(marker('after-plot'));
  }finally{await run.dispose();}
  expect(examplesForMode('math').map(example=>example.id)).toEqual(['math-curves','math-area','math-sine','math-symbolic','math-definite','algebra-2d','algebra-3d']);
  expect(examplesForMode('ml').map(example=>example.id)).toEqual(['ml-neuron','ml-classifier','ml-regression','dictionary','attention','transformer','nanogpt']);
  expect(examplesForMode('other').map(example=>example.id)).toEqual(['iframe','interactive']);
});

it('changing polynomial Properties updates both connected plots without any coefficient input',async()=>{
  const project=parseDiagram(serializeDiagram(learningExamples.find(example=>example.id==='math-curves')!.project));
  project.nodes.find(node=>node.id==='polynomial')!.data.parameters!.coefficients=[0,0,0,1];
  const run=await execute(project);
  try{
    expect(run.values.derivative['out-0'].expression).toBe('3 * x ^ 2');
    expect(run.values['original-plot']['out-0'].at(-1)).toEqual([3,27]);
    expect(run.values['derivative-plot']['out-0'].at(-1)).toEqual([3,27]);
  }finally{await run.dispose();}
});

it('plots zero consistently at the ReLU knee',async()=>{
  const neuron=learningExamples.find(example=>example.id==='ml-neuron')!;
  const run=await execute(neuron.project,{input:'{"min":-3,"max":3,"step":0.1,"initial":0}'});
  try{
    expect(run.values['before-plot']['out-0']).toEqual([0,0]);
    expect(run.values['after-plot']['out-0']).toEqual([0,0]);
    expect(run.values.output['out-0']).toBe(0);
  }finally{await run.dispose();}
});
