export const numericRender = `function render({ state }) {
  // state.result: scalar, vector, matrix or tensor, computed by run().
  const fontSize = 24;
  const precision = 4;
  return <MathValue value={state.result} fontSize={fontSize} precision={precision}/>;
}`;

// Plain-language contracts travel with inserted blocks and appear in Code help.
const explanations: Record<string,string> = {
  MatMul: 'Cᵢⱼ = Σₖ AᵢₖBₖⱼ. Each result is a row-column dot product; inner dimensions must match.',
  Add: 'A + B, element by element; A scalar or compatible trailing dimensions broadcast across the other tensor.',
  Multiply: 'A × B, element by element with broadcasting. Use Matrix multiply for a matrix product.',
  Dot: 'a · b = Σᵢ aᵢbᵢ. Multiply corresponding vector entries, then sum them.',
  Cross: 'a × b = [a₂b₃−a₃b₂, a₃b₁−a₁b₃, a₁b₂−a₂b₁]. Requires two 3D vectors.',
  Transpose: 'Reverse the tensor axis order. For a matrix, rows become columns: result[j][i] = A[i][j].',
  Softmax: 'pᵢ = exp(xᵢ − max(x)) / Σⱼ exp(xⱼ − max(x)). Normalize along the last axis; subtracting the maximum prevents overflow.',
  GELU: 'GELU(x) ≈ 0.5x · (1 + tanh(√(2/π) · (x + 0.044715x³))). Apply this approximation to each tensor entry.',
  LayerNorm: 'y = (x − mean(x)) / √(variance(x) + epsilon), along the last axis. This prototype omits learned scale and bias.',
  Reshape: 'Rearrange the same flattened values into the configured shape. The number of elements must stay the same.',
  TensorContract: 'Sum products over the last axis of A and the first axis of B. All remaining axes form the result shape.',
  Attention: 'Attention(Q,K,V) = softmax(QKᵀ / √dₖ)V. Compare queries with keys, scale scores, optionally mask future positions, normalize each row, then mix value rows. A single attention head; no training or dropout.',
  Linear: 'Y = XW + b. Multiply features by the weight matrix, then broadcast the bias over rows.',
};

const definitions = [
  ['MatMul', 'Matrix multiply', 'AB', 'matmul', 2, { a: [[1,2],[3,4]], b: [[1],[2]] }],
  ['Add', 'Add / residual', '+', 'add', 2, { a: [[1,2]], b: [[3,4]] }],
  ['Multiply', 'Multiply / scale', '×', 'multiply', 2, { a: [[1,2]], b: 0.5 }],
  ['Dot', 'Dot product', 'a·b', 'dot', 2, { a: [1,2,3], b: [4,5,6] }],
  ['Cross', 'Cross product', 'a×b', 'cross', 2, { a: [1,0,0], b: [0,1,0] }],
  ['Transpose', 'Transpose', 'Aᵀ', 'transpose', 1, { a: [[1,2],[3,4]] }],
  ['Softmax', 'Softmax', 'σ', 'softmax', 1, { a: [[1,2,3]] }],
  ['GELU', 'GELU', 'φ', 'gelu', 1, { a: [[-1,0,1]] }],
  ['LayerNorm', 'Layer norm', 'LN', 'layerNorm', 1, { a: [[1,2,3]], epsilon: 0.00001 }],
  ['Reshape', 'Reshape tensor', '↔', 'reshape', 1, { a: [[1,2],[3,4]], shape: [4] }],
  ['TensorContract', 'Tensor contract', '⊗', 'tensorContract', 2, { a: [[1,2],[3,4]], b: [[1],[2]] }],
  ['Attention', 'Scaled attention', 'QKV', 'attention', 3, { a: [[1,0],[0,1]], b: [[1,0],[0,1]], c: [[1,2],[3,4]], causal: false }],
  ['Linear', 'Linear projection', 'Wx+b', 'linear', 3, { a: [[1,2]], b: [[1,0],[0,1]], c: [[0,0]] }],
] as const;
const baseOperatorRecipes = Object.fromEntries(definitions.map(([id, label, symbol, fn, count, defaults]) => {
  const args = Array.from({length:count},(_,i)=>`inputs.input${i+1} ?? config.${['a','b','c'][i]}`);
  if (fn === 'layerNorm') args.push('config.epsilon ?? 1e-5');
  if (fn === 'reshape') args.push('config.shape');
  if (fn === 'attention') args.push('config.causal ?? false');
  const calculation = fn === 'linear' ? `modules.tensorMath.add(modules.tensorMath.matmul(${args[0]}, ${args[1]}), ${args[2]})` : `modules.tensorMath.${fn}(${args.join(', ')})`;
  return [id, { label, symbol, description: explanations[id], category: 'Operators', inputs: count, outputs: 1, value: JSON.stringify(defaults), source: `// ${explanations[id]}\nawait modules.tensorMath.ready;\n// Inputs override the example defaults stored in Parameter.\nconst config = JSON.parse(value);\nif (!modules.tensorMath) throw new Error('Import the math library from Libraries.');\nreturn ${calculation};`, render: numericRender }];
}));
export const operatorRecipes = {
  ...baseOperatorRecipes,
  Gain: { description:'y = gain × input. Multiply each scalar or tensor element by the configured gain.', label: 'Gain', symbol: 'K', category: 'Operators', inputs: 1, outputs: 1, value: '2', source: `await modules.tensorMath.ready;
const gain = modules.tensorMath.parse(value);
if (typeof gain !== 'number') throw new Error('Enter a numeric gain.');
return modules.tensorMath.multiply(inputs.input1 ?? 0, gain);`, render: numericRender },
};
export const sinkRecipes = {
  GeneralView: { label: 'General viewer', symbol: '{}', category: 'Sinks', inputs: 1, outputs: 0, value: '', source: `// Inspect any JSON-compatible JavaScript value, including project object previews.
state.result = inputs.input1 ?? null;
await render();`, render: `// state.result: the value received on input1 (objects, arrays, strings or scalars).
// Tune the font size and JSON indentation here; non-finite numbers stay visible.
const fontSize = 12;
const value = state.result;
const type = value === null ? 'null' : Array.isArray(value) ? 'Array · ' + value.length : typeof value;
const formatted = JSON.stringify(value, (_key, item) => typeof item === 'number' && !Number.isFinite(item) ? String(item) : item, 2);
return <div style={{padding:12,width:'100%',height:'100%',boxSizing:'border-box',overflow:'auto',fontFamily:'ui-monospace,monospace'}}>
  <div style={{fontSize:10,color:'#737373',marginBottom:8}}>{type}</div>
  <pre style={{fontSize,color:'inherit',margin:0,whiteSpace:'pre-wrap',overflowWrap:'anywhere',textAlign:'left'}}>{formatted ?? 'undefined'}</pre>
</div>;` },
  MathView: { label: 'Math viewer', symbol: '▦', category: 'Sinks', inputs: 1, outputs: 0, value: '', source: `state.result = inputs.input1;\nawait render();`, render: numericRender },
  LineGraph: {
    label: 'Line graph', symbol: '⌁', category: 'Sinks', inputs: 1, outputs: 0, value: '',
    source: `// Accept a numeric vector or retain the latest scalar samples.
const input = inputs.input1;
if (Array.isArray(input)) {
  if (!input.every(Number.isFinite)) throw new Error('Line graph expects a numeric vector.');
  state.samples = input.slice(-128);
} else if (typeof input === 'number' && Number.isFinite(input)) {
  state.samples = [...(state.samples ?? []), input].slice(-128);
} else {
  state.samples ??= [];
}`,
    render: `function render({ state }) {
  if (!state.samples.length) return <span>Connect a vector or numeric signal</span>;
  const points = state.samples.map((value, index) => [index, value]);
  return <MathPlot points={points} label="Line graph" />;
}`,
  },
  ScatterPlot: {
    label: 'Scatter plot', symbol: '⠿', category: 'Sinks', inputs: 1, outputs: 0, value: '',
    source: `// Each point is an [x, y] pair. Plotting stays in Render.
const points = inputs.input1;
if (points != null && (!Array.isArray(points) || !points.every(point => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite)))) {
  throw new Error('Scatter plot expects [[x, y], ...].');
}
state.points = (points ?? []).slice(0, 256);`,
    render: `function render({ state }) {
  if (!state.points.length) return <span>Connect [x, y] pairs</span>;
  return <MathPlot points={state.points} scatter label="Scatter plot" />;
}`,
  },
};
