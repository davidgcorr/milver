import { expect, it } from 'vitest';
import { buildBlockModule, completeFunction, insertFunctionSnippet } from './block-code';
import { makeJsNode } from './js-recipes';
it('stores full editable functions and runs them with shared state and render lifecycle',async()=>{
  const node=makeJsNode('DOM',{x:0,y:0});
  expect(node.data.module).toMatch(/^async function run\(/);
  expect(node.data.render).toMatch(/^function render\(/);
  const source=buildBlockModule(`async function run() { state.result = inputs.input1 * 2; emit(state.result); await render(); }`, `async function render() { element.textContent = 'Value: ' + state.result; }`);
  const module=await import(/* @vite-ignore */ `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
  const element={textContent:''},outputs:number[]=[];
  const mounted=await module.default({element,state:{},inputs:{input1:3},emit:(x:number)=>outputs.push(x)});
  expect(element.textContent).toBe('Value: 6');
  await mounted.update({input1:5},'');
  expect(element.textContent).toBe('Value: 10');expect(outputs).toEqual([6,10]);
  await mounted.destroy();
});
it('keeps earlier body-only projects working and inserts snippets inside the function',()=>{
  const wrapped=completeFunction('emit(1);','run');
  expect(completeFunction(wrapped,'run')).toBe(wrapped);
  expect(insertFunctionSnippet(wrapped,'await render();')).toMatch(/await render\(\);\s*}$/);
  expect(()=>buildBlockModule('emit(1);','element.textContent="OK";')).not.toThrow();
});
it('declares tunable fields from Code and Render and reads updated values without resetting them', async () => {
  const source = buildBlockModule(`async function run({ defineProperty }) { emit(defineProperty('gain', { type: 'number', default: 2 }) * (inputs.input1 ?? 1)); }`, `async function render({ defineProperty }) { element.textContent = defineProperty('title', { type: 'text', default: 'Hello' }); }`);
  const module = await import(/* @vite-ignore */ `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
  const element = { textContent: '' }, outputs: number[] = [], definitions: unknown[] = [];
  const mounted = await module.default({ element, inputs: { input1: 3 }, state: {}, emit: (v: number) => outputs.push(v), setProperty: (path: string, value: unknown) => definitions.push({ path, value }) });
  expect(outputs).toEqual([6]); expect(element.textContent).toBe('Hello'); expect(definitions).toHaveLength(2);
  await mounted.update({ input1: 4 }, '', {}, { parameters: { gain: 5, title: 'Tuned' } });
  expect(outputs).toEqual([6, 20]); expect(element.textContent).toBe('Tuned'); expect(definitions).toHaveLength(2);
  await mounted.destroy();
});
it('keeps top-level parameter declarations reactive and publishes pure return values',async()=>{
  const source=buildBlockModule(`
defineParameters({gain:{type:'number',default:2},offset:{type:'number',default:1}});

// Domain logic is a pure helper, separate from parameter registration and rendering.
function scale(x, gain, offset) {
  return x * gain + offset;
}

function run({inputs,parameters}) {
  return scale(inputs.input1, parameters.gain, parameters.offset);
}`,`async function render({state}) { element.textContent = String(state.result); }`);
  const module=await import(/* @vite-ignore */ `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
  const outputs:unknown[]=[],definitions:unknown[]=[],element={textContent:''};
  const mounted=await module.default({element,state:{},inputs:{input1:3},emit:(v:unknown)=>outputs.push(v),setProperty:(path:string,field:unknown)=>definitions.push({path,field})});
  expect(outputs).toEqual([7]);expect(definitions).toHaveLength(2);
  await mounted.update({input1:3},'',{},{parameters:{gain:5,offset:2}});
  expect(outputs).toEqual([7,17]);expect(element.textContent).toBe('17');expect(definitions).toHaveLength(2);
  await mounted.destroy();
});
it('publishes named return values to their mapped ports without putting UI in the calculation',async()=>{
  const moduleSource=buildBlockModule('function run() { return { sum: 5, product: 6 }; }','async function render() {}');
  const module=await import(/* @vite-ignore */ `data:text/javascript;base64,${Buffer.from(moduleSource).toString('base64')}`);
  const emit=(_:unknown,_port?:string)=>{};const calls:unknown[]=[];
  const runtime=await module.default({element:{},ports:[{id:'out-0',type:'output',variable:'sum'},{id:'out-1',type:'output',variable:'product'}],emit:(...args:Parameters<typeof emit>)=>calls.push(args)});
  expect(calls).toEqual([[5,'sum'],[6,'product']]);await runtime.destroy();
});
it('rejects invalid pure returns without corrupting saved state and can run again after correction',async()=>{
  const source=buildBlockModule('function run({inputs}) { return inputs.input1; }','async function render() {}');
  const module=await import(/* @vite-ignore */ `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
  const state:Record<string,unknown>={};
  await expect(module.default({state,element:{},inputs:{input1:NaN},emit(){}})).rejects.toThrow('supported JSON');
  expect(state).toEqual({});
  const outputs:unknown[]=[];
  const mounted=await module.default({state,element:{},inputs:{input1:15},emit:(value:unknown)=>outputs.push(value)});
  expect(outputs).toEqual([15]);expect(state.result).toBe(15);await mounted.destroy();
});
