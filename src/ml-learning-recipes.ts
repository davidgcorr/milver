import type { JsRecipe } from './js-recipes';
import { numericRender } from './operator-recipes';

export const mlLearningRecipes: Record<string,JsRecipe> = {
  MeanSquaredError: {
    label:'Mean squared error',symbol:'MSE',category:'Learning',inputs:2,outputs:1,inputNames:['predictions','targets'],outputNames:['loss'],
    value:'{"predictions":[1,2,3],"targets":[2,3,4]}',
    description:'MSE = mean((prediction − target)²). Flatten equally shaped numeric tensors, square each error, and average. Zero means a perfect fit.',
    source:`const config = JSON.parse(value);
const predictions = inputs.input1 ?? config.predictions, targets = inputs.input2 ?? config.targets;
function shape(item) {
  if (!Array.isArray(item)) { if (!Number.isFinite(item)) throw new Error('Use finite numeric values.'); return []; }
  if (!item.length) throw new Error('Inputs cannot be empty.');
  const inner = shape(item[0]);
  if (!item.every(row=>JSON.stringify(shape(row))===JSON.stringify(inner))) throw new Error('Inputs must be rectangular.');
  return [item.length,...inner];
}
if (JSON.stringify(shape(predictions)) !== JSON.stringify(shape(targets))) throw new Error('Predictions and targets must have the same shape.');
const flatten = item => Array.isArray(item) ? item.flatMap(flatten) : [item];
const p = flatten(predictions), t = flatten(targets);
state.result = p.reduce((sum,y,i)=>sum+(y-t[i])**2,0)/p.length;
if (!Number.isFinite(state.result)) throw new Error('Loss exceeds the finite range.');
emit(state.result);
await render();`,render:numericRender,
  },
  TrainLinear: {
    label:'Train linear regression',symbol:'∇',category:'Learning',inputs:1,outputs:3,inputNames:['training pairs'],outputNames:['model','predictions','loss history'],
    value:'{"data":[[-2,-3],[-1,-1],[0,1],[1,3],[2,5]],"learningRate":0.05,"steps":100}',
    description:'Fit y = wx + b with batch gradient descent. MSE = mean((wx+b−y)²); dw = mean(2·error·x), db = mean(2·error). Update w -= rate·dw and b -= rate·db. Each run starts from zero for reproducible experiments.',
    source:`const config = JSON.parse(value);
const data = inputs.input1 ?? config.data;
if (!Array.isArray(data) || data.length < 2 || data.length > 1000 || !data.every(p=>Array.isArray(p) && p.length===2 && p.every(Number.isFinite))) throw new Error('Provide 2–1000 finite [x,y] training pairs.');
const rate = config.learningRate, steps = config.steps;
if (!Number.isFinite(rate) || rate<=0 || rate>1 || !Number.isInteger(steps) || steps<1 || steps>2000) throw new Error('Use 0 < learningRate ≤ 1 and 1–2000 steps.');
let weight = 0, bias = 0;
const loss = () => data.reduce((sum,[x,y])=>sum+(weight*x+bias-y)**2,0)/data.length;
state.losses = [loss()];
for (let step=0; step<steps; step++) {
  let dw = 0, db = 0;
  for (const [x,y] of data) {
    const error = weight*x+bias-y;
    dw += 2*error*x/data.length;
    db += 2*error/data.length;
  }
  weight -= rate*dw;
  bias -= rate*db;
  state.losses.push(loss());
  if (!Number.isFinite(state.losses.at(-1))) throw new Error('Training diverged. Reduce learningRate or scale the training data.');
}
state.model = {weight,bias,loss:state.losses.at(-1)};
state.predictions = data.map(([x])=>[x,weight*x+bias]);
emit(state.model,'output1');
emit(state.predictions,'output2');
emit(state.losses,'output3');
await render();`,
    render:`function render({state}) {
  const losses = state.losses;
  return <div style={{padding:8,width:'100%',height:'100%',display:'flex',flexDirection:'column',fontSize:12}}>
    <strong>Learning y = wx + b</strong>
    <p style={{margin:4}}>w = {state.model.weight.toFixed(4)} · b = {state.model.bias.toFixed(4)}</p>
    <div style={{flex:1,minHeight:110}}><MathPlot points={losses.map((loss, step) => [step, loss])} label="Training loss" /></div>
    <small>MSE {losses[0].toPrecision(4)} → {state.model.loss.toPrecision(4)} · {losses.length-1} updates</small>
  </div>;
}`,
  },
};
