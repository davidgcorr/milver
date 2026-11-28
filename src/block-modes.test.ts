import { expect, it } from 'vitest';
import { blockModes, modeById } from './block-modes';
import { jsRecipes, makeJsNode } from './js-recipes';
import { mlLearningRecipes } from './ml-learning-recipes';
import { learningRecipes } from './learning-recipes';
import { buildBlockModule } from './block-code';
import { sandbox } from './test-utils/module-sandbox';
import { parseDiagram, serializeDiagram } from './model';

it('resolves every mode group and exposes new learning recipes in All blocks',()=>{
  expect(new Set(blockModes.map(mode=>mode.id)).size).toBe(blockModes.length);
  for(const mode of blockModes) for(const group of mode.groups){
    expect(new Set(group.recipes).size).toBe(group.recipes.length);
    for(const id of group.recipes) expect(jsRecipes[id],`${mode.id}/${id}`).toBeDefined();
  }
  expect(modeById('unknown').id).toBe('all');
  const all=blockModes[0].groups.flatMap(group=>group.recipes);
  for(const id of Object.keys({...learningRecipes,...mlLearningRecipes}))expect(all).toContain(id);
});
async function run(id:string, input:unknown={}, config?:object){
  const node=makeJsNode(id,{x:0,y:0});
  const runtime=await sandbox(buildBlockModule(node.data.module!,'async function render() {}'),[],{},{ports:node.data.ports});
  try{
    await runtime.send(config ? JSON.stringify(config) : node.data.value,input,node.data);
    const errors=runtime.messages.filter(m=>m.type==='mask-error');
    return {outputs:runtime.messages.filter(m=>m.type==='mask-output'),errors};
  } finally {runtime.dispose();}
}
it('runs polynomial, derivative and integral algorithms through the real sandbox and port mappings',async()=>{
  const config={coefficients:[0,0,1],min:0,max:1,samples:101};
  const plot=await run('Polynomial',{},config);
  expect(plot.errors).toEqual([]);expect(plot.outputs[0].value[100]).toEqual([1,1]);
  const derivative=await run('Derivative',{'in-0':[3,2,4]},config);
  expect(derivative.errors).toEqual([]);expect(derivative.outputs.map(m=>m.value)[0]).toEqual([2,8]);
  expect(derivative.outputs[1].value[100]).toEqual([1,10]);
  const area=await run('Integral',{},config);
  expect(area.errors).toEqual([]);expect(area.outputs[0].value).toBeCloseTo(1/3,4);
  const secondDerivative=await run('Derivative',{'in-0':derivative.outputs[0].value},config);
  expect(secondDerivative.outputs[0].value).toEqual([8]);
});
it('solves real equations and applies activations across tensor dimensions',async()=>{
  expect((await run('SolveEquation')).outputs[0].value).toEqual([-2,2]);
  expect((await run('SolveEquation',{'in-0':[1,0,1]})).outputs[0].value).toEqual([]);
  expect((await run('SolveEquation',{'in-0':[-6,2]})).outputs[0].value).toEqual([3]);
  expect((await run('ReLU',{'in-0':[[-2,1],[0,3]]})).outputs[0].value).toEqual([[0,1],[0,3]]);
  expect((await run('Sigmoid',{'in-0':0})).outputs[0].value).toBe(0.5);
  expect((await run('Divide')).outputs[0].value).toBe(3);
});
it('rejects invalid parameters and preserves editable algorithms in project JSON',async()=>{
  for(const [id,input,config] of [
    ['Divide',{'in-1':0},undefined],
    ['Derivative',{}, {coefficients:[1,2],min:0,max:1,samples:1}],
    ['Integral',{}, {coefficients:[1,2],min:2,max:1}],
    ['SolveEquation',{'in-0':[0,0,0]},undefined],
    ['Polynomial',{'in-0':['bad']},undefined],
  ] as const){const result=await run(id,input,config);expect(result.outputs,id).toEqual([]);expect(result.errors.length,id).toBeGreaterThan(0);}
  for(const id of Object.keys({...learningRecipes,...mlLearningRecipes})){
    const node=makeJsNode(id,{x:0,y:0});
    expect(()=>buildBlockModule(node.data.module!,node.data.render!)).not.toThrow();
    const doc={version:1 as const,name:'Learning',nodes:[node],edges:[],viewport:{x:0,y:0,zoom:1}};
    expect(parseDiagram(serializeDiagram(doc)).nodes[0].data.module).toBe(node.data.module);
  }
});

it('places every prepared block in a mode and puts notation and UI blocks in the right toolkits',()=>{
  const ids=(mode:string)=>modeById(mode).groups.flatMap(group=>group.recipes);
  expect(ids('math')).toContain('LaTeX');expect(ids('ml')).toContain('MatrixActivation');
  expect(ids('other')).toContain('Three.js');expect(ids('math')).not.toContain('Three.js');
  for(const id of Object.keys(jsRecipes).filter(id=>!['Clock','MathView'].includes(id)))expect(ids('all'),id).toContain(id);
  for(const mode of blockModes)expect(new Set(ids(mode.id)).size).toBe(ids(mode.id).length);
});
it('checks sampled-point ordering and ML training parameters before publishing results',async()=>{
  for(const [id,input,config] of [
    ['SampledDerivative',{'in-0':[[0,0],[0,1]]},undefined],
    ['SampledIntegral',{'in-0':[[1,0],[0,1]]},undefined],
    ['MeanSquaredError',{'in-0':[[1,2]],'in-1':[1,2]},undefined],
    ['TrainLinear',{}, {data:[[0,1],[1,3]],learningRate:0,steps:100}],
    ['TrainLinear',{}, {data:[[0,1],[1,3]],learningRate:0.1,steps:2001}],
    ['TrainLinear',{'in-0':[[1]]},undefined],
  ] as const){const result=await run(id,input,config);expect(result.outputs,id).toEqual([]);expect(result.errors.length,id).toBeGreaterThan(0);}
  const config={data:[[0,1],[1,3]],learningRate:0.05,steps:10};
  expect((await run('TrainLinear',{},config)).outputs).toEqual((await run('TrainLinear',{},config)).outputs);
});
