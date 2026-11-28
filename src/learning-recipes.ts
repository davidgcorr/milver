import type { JsRecipe } from './js-recipes';
import { numericRender } from './operator-recipes';

// Each recipe carries its own readable algorithm into the saved project.
// Coefficients use ascending powers: [c0, c1, c2] means c0 + c1*x + c2*x².
const polynomialSetup = `const config = JSON.parse(value);
const coefficients = inputs.input1 ?? config.coefficients;
if (!Array.isArray(coefficients) || !coefficients.length || !coefficients.every(Number.isFinite)) throw new Error('Use a nonempty vector of finite coefficients, in ascending powers.');
const evaluate = (terms, x) => terms.reduce((sum, coefficient, power) => sum + coefficient * x ** power, 0);`;
const sampleSetup = `const min = config.min ?? -5, max = config.max ?? 5, samples = config.samples ?? 101;
if (!Number.isFinite(min) || !Number.isFinite(max) || min >= max || !Number.isInteger(samples) || samples < 2 || samples > 1000) throw new Error('Use finite min < max and 2–1000 samples.');`;
export const curveRender = `function render({ state }) {
  // Plotting and layout stay in Render; the calculation only produces points.
  return <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', padding: 8 }}>
    <small>{state.formula}</small>
    <div style={{ flex: 1, minHeight: 110 }}>
      <MathPlot points={state.points} shade={state.area !== undefined} />
    </div>
    {state.area !== undefined && <small>Signed area ≈ {state.area.toPrecision(6)} (trapezoids)</small>}
  </div>;
}`;
const curveValue = JSON.stringify({ coefficients: [0,0,1], min: -5, max: 5, samples: 101 });
const scalar = (label: string, symbol: string, description: string, calculation: string, defaults: object): JsRecipe => ({
  label, symbol, description, category: 'Basic math', inputs: 2, outputs: 1, value: JSON.stringify(defaults), render: numericRender,
  source: `const config = JSON.parse(value);
const a = inputs.input1 ?? config.a, b = inputs.input2 ?? config.b;
if (!Number.isFinite(a) || !Number.isFinite(b)) throw new Error('Connect finite scalar numbers.');
${calculation}
if (!Number.isFinite(state.result)) throw new Error('Result is outside the finite real numbers.');
emit(state.result);
await render();`,
});
export const learningRecipes: Record<string, JsRecipe> = {
  Subtract: scalar('Subtract', '−', 'a − b. Subtract the second scalar input from the first.', 'state.result = a - b;', {a:5,b:2}),
  Divide: scalar('Divide', '÷', 'a / b. Division by zero is undefined.', "if (b === 0) throw new Error('Cannot divide by zero.');\nstate.result = a / b;", {a:6,b:2}),
  Power: scalar('Power', 'xⁿ', 'a raised to the power b, restricted to finite real results.', 'state.result = a ** b;', {a:2,b:3}),
  SampleFunction: {
    label:'Sample function',symbol:'sin',category:'Algebra & calculus',inputs:0,outputs:1,outputNames:['points'],
    value:'{"min":0,"max":6.283185307179586,"samples":201}',
    description:'Sample an editable function f(x), initially sin(x). Change f in Code to explore cos, exp, or your own expression. Output: [x,y] pairs for Sampled derivative, Sampled integral, or Scatter plot.',
    source:`const config = JSON.parse(value);
${sampleSetup}
// Edit this ordinary function to try Math.cos(x), Math.exp(x), or x*x.
const f = x => Math.sin(x);
state.formula = 'f(x) = sin(x)';
state.points = Array.from({length:samples},(_,i)=>{const x=min+(max-min)*i/(samples-1);return [x,f(x)];});
if (!state.points.every(p=>p.every(Number.isFinite))) throw new Error('Function must be finite across the sampling interval.');
emit(state.points);
await render();`,render:curveRender,
  },
  SampledDerivative: {
    label:'Sampled derivative',symbol:'Δy/Δx',category:'Algebra & calculus',inputs:1,outputs:1,inputNames:['points'],outputNames:['derivative points'],value:'[[0,0],[1,1],[2,4]]',
    description:'Approximate dy/dx from ordered [x,y] pairs. Interior samples use a centered secant; endpoints use one-sided differences. Use more closely spaced samples for better accuracy.',
    source:`const points = inputs.input1 ?? JSON.parse(value);
if (!Array.isArray(points) || points.length<2 || points.length>1000 || !points.every((p,i)=>Array.isArray(p) && p.length===2 && p.every(Number.isFinite) && (i===0 || p[0]>points[i-1][0]))) throw new Error('Use 2–1000 finite [x,y] pairs with strictly increasing x.');
state.formula = 'dy/dx ≈ Δy / Δx';
state.points = points.map(([x],i)=>{
  const [x0,y0] = points[Math.max(0,i-1)], [x1,y1] = points[Math.min(points.length-1,i+1)];
  return [x,(y1-y0)/(x1-x0)];
});
if (!state.points.every(p=>p.every(Number.isFinite))) throw new Error('Derivative exceeds the finite range.');
emit(state.points);
await render();`,render:curveRender,
  },
  SampledIntegral: {
    label:'Sampled integral',symbol:'∫Δx',category:'Algebra & calculus',inputs:1,outputs:2,inputNames:['points'],outputNames:['area','points'],value:'[[0,0],[1,1],[2,4]]',
    description:'Approximate the signed area under any sampled function. Sum trapezoids (y₀+y₁)(x₁−x₀)/2. Supports uneven spacing with increasing x; the shaded plot shows the integration interval.',
    source:`const points = inputs.input1 ?? JSON.parse(value);
if (!Array.isArray(points) || points.length<2 || points.length>1000 || !points.every((p,i)=>Array.isArray(p) && p.length===2 && p.every(Number.isFinite) && (i===0 || p[0]>points[i-1][0]))) throw new Error('Use 2–1000 finite [x,y] pairs with strictly increasing x.');
state.formula = 'Signed area · trapezoidal approximation';
state.points = points;
state.area = 0;
for (let i=1;i<points.length;i++) {
  const [x0,y0]=points[i-1], [x1,y1]=points[i];
  state.area += (y0+y1)*(x1-x0)/2;
}
if (!Number.isFinite(state.area)) throw new Error('Area exceeds the finite range.');
emit(state.area,'output1');
emit(state.points,'output2');
await render();`,render:curveRender,
  },
  Polynomial: {
    inputNames:['coefficients'],outputNames:['points'],label:'Polynomial samples',symbol:'f(x)',category:'Algebra & calculus',inputs:1,outputs:1,value:curveValue,
    description:'f(x) = Σ cᵢxⁱ. Input: coefficients [c₀,c₁,…]. Output: sampled [x,y] pairs. Fan the same coefficient vector into Derivative or Integral. Connect points to Scatter plot.',
    source:`${polynomialSetup}\n${sampleSetup}
state.formula = 'f(x) = ' + coefficients.map((c,i)=>c+'·x^'+i).join(' + ');
state.points = Array.from({length:samples}, (_,i)=> { const x = min + (max-min)*i/(samples-1); return [x,evaluate(coefficients,x)]; });
if (!state.points.every(p=>p.every(Number.isFinite))) throw new Error('Polynomial exceeds the finite range.');
emit(state.points);
await render();`,render:curveRender,
  },
  Derivative: {
    inputNames:['coefficients'],outputNames:['derivative','points'],label:'Polynomial derivative samples',symbol:'d/dx',category:'Algebra & calculus',inputs:1,outputs:2,value:curveValue,
    description:'d(cᵢxⁱ)/dx = i·cᵢxⁱ⁻¹. Exact polynomial differentiation. Output 1: derivative coefficients; output 2: sampled derivative curve.',
    source:`${polynomialSetup}\n${sampleSetup}
// The constant vanishes; each remaining coefficient is multiplied by its power.
const derivative = coefficients.slice(1).map((c,i)=>c*(i+1));
if (!derivative.length) derivative.push(0);
state.formula = "f′(x) = " + derivative.map((c,i)=>c+'·x^'+i).join(' + ');
state.points = Array.from({length:samples}, (_,i)=> { const x = min+(max-min)*i/(samples-1); return [x,evaluate(derivative,x)]; });
if (!state.points.every(p=>p.every(Number.isFinite))) throw new Error('Derivative exceeds the finite range.');
emit(derivative, 'output1');
emit(state.points, 'output2');
await render();`,render:curveRender,
  },
  Integral: {
    inputNames:['coefficients'],outputNames:['area','points'],label:'Polynomial area samples',symbol:'∫',category:'Algebra & calculus',inputs:1,outputs:2,value:curveValue,
    description:'∫ f(x) dx over [min,max], approximated by trapezoids: Σ (yᵢ+yᵢ₊₁)·Δx/2. Output 1: signed area; output 2: sampled curve. Increase samples to improve accuracy.',
    source:`${polynomialSetup}\n${sampleSetup}
state.formula = '∫ f(x) dx · [' + min + ', ' + max + ']';
state.points = Array.from({length:samples}, (_,i)=> { const x = min+(max-min)*i/(samples-1); return [x,evaluate(coefficients,x)]; });
// Add the signed area of each trapezoid between neighboring samples.
state.area = 0;
for (let i=1; i<state.points.length; i++) {
  const [x0,y0] = state.points[i-1], [x1,y1] = state.points[i];
  state.area += (y0+y1)*(x1-x0)/2;
}
if (!Number.isFinite(state.area)) throw new Error('Integral exceeds the finite range.');
emit(state.area, 'output1');
emit(state.points, 'output2');
await render();`,render:curveRender,
  },
  SolveEquation: {
    inputNames:['coefficients'],outputNames:['roots'],label:'Solve equation',symbol:'= 0',category:'Algebra & calculus',inputs:1,outputs:1,value:'{"coefficients":[-4,0,1]}',
    description:'Solve c + bx + ax² = 0 for real roots. Input: [c,b] or [c,b,a]. Uses x = (−b ± √(b²−4ac))/(2a); negative discriminants produce no real roots.',
    source:`${polynomialSetup}
if (coefficients.length > 3) throw new Error('Use a linear or quadratic polynomial.');
const [c,b=0,a=0] = coefficients;
if (a === 0 && b === 0 && c === 0) throw new Error('Every real number solves 0 = 0.');
const discriminant = b*b - 4*a*c;
state.result = a === 0 ? (b === 0 ? [] : [-c/b]) : discriminant < 0 ? [] : discriminant === 0 ? [-b/(2*a)] : [(-b-Math.sqrt(discriminant))/(2*a),(-b+Math.sqrt(discriminant))/(2*a)];
if (!state.result.every(Number.isFinite)) throw new Error('Roots exceed the finite range.');
emit(state.result);
await render();`,render:numericRender,
  },
  ...Object.fromEntries([
    ['ReLU','ReLU','max(0,x)','Math.max(0,x)'],
    ['Sigmoid','Sigmoid','1 / (1 + exp(−x))','1 / (1 + Math.exp(-x))'],
    ['Tanh','Tanh','tanh(x)','Math.tanh(x)'],
  ].map(([id,label,formula,expression])=>[id,{
    label,symbol:id==='ReLU'?'⌝':id==='Tanh'?'tanh':'σ',category:'Activations',inputs:1,outputs:1,value:'[-2,-1,0,1,2]',
    description:formula+'. Applied element by element to a scalar, vector, or nested tensor. Shape is preserved.',
    source:`const input = inputs.input1 ?? JSON.parse(value);
// Recurse over dimensions; apply the same scalar formula at every leaf.
function activate(item) {
  if (Array.isArray(item)) return item.map(activate);
  if (!Number.isFinite(item)) throw new Error('Use finite numeric values.');
  const x = item;
  return ${expression};
}
state.result = activate(input);
emit(state.result);
await render();`,render:numericRender,
  }])),
};
