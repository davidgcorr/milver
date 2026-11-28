// Operation blocks identify the calculation. Values belong in dedicated viewers.
export const operationSymbols: Record<
  string,
  { symbol: string; tex?: string }
> = {
  Add: { symbol: '+', tex: '+' },
  Subtract: { symbol: '−', tex: '-' },
  Multiply: { symbol: '×', tex: '\\times' },
  Divide: { symbol: '÷', tex: '\\div' },
  Power: { symbol: 'xⁿ', tex: 'x^n' },
  Gain: { symbol: 'K', tex: 'K' },
  MatMul: { symbol: 'AB', tex: 'AB' },
  MatrixProduct: { symbol: 'AB', tex: 'AB' },
  Dot: { symbol: '·', tex: '\\cdot' },
  Cross: { symbol: '×', tex: '\\times' },
  Transpose: { symbol: 'Aᵀ', tex: 'A^T' },
  Reshape: { symbol: '↔', tex: '\\leftrightarrow' },
  TensorContract: { symbol: '⊗', tex: '\\otimes' },
  Linear: { symbol: 'Wx+b', tex: 'Wx+b' },
  Softmax: { symbol: 'σ', tex: '\\sigma' },
  Sigmoid: { symbol: 'σ', tex: '\\sigma' },
  GELU: { symbol: 'φ', tex: '\\phi' },
  ReLU: { symbol: 'ReLU' },
  Tanh: { symbol: 'tanh', tex: '\\tanh' },
  LayerNorm: { symbol: 'LN' },
  Attention: { symbol: 'QKV' },
  MeanSquaredError: { symbol: 'MSE' },
  TrainLinear: { symbol: '∇', tex: '\\nabla' },
  SymbolicDerivative: { symbol: 'd/dx', tex: '\\frac{d}{dx}' },
  Derivative: { symbol: 'd/dx', tex: '\\frac{d}{dx}' },
  SampledDerivative: { symbol: 'Δy/Δx', tex: '\\frac{\\Delta y}{\\Delta x}' },
  IntegralFunction: { symbol: '∫', tex: '\\int' },
  FunctionIntegral: { symbol: '∫', tex: '\\int' },
  Integral: { symbol: '∫', tex: '\\int' },
  SampledIntegral: { symbol: '∫', tex: '\\int' },
  SolveEquation: { symbol: '= 0', tex: '=0' },
};
export const definitionSymbols: Record<
  string,
  { symbol: string; tex?: string }
> = {
  FunctionDefinition: { symbol: 'f(x)', tex: 'f(x)' },
  LatexFunction: { symbol: 'TeX → f', tex: '\\mathrm{TeX} \\to f' },
};
export function symbolRender(definition: { symbol: string; tex?: string }) {
  const content = definition.tex
    ? `<Latex tex={${JSON.stringify(definition.tex)}} fontSize={42}/>`
    : `<span style={{fontSize:36,fontWeight:500}}>${definition.symbol}</span>`;
  return `function render() {
  // This is the operation symbol. Connect an Expression viewer to see the output.
  return <div data-block-symbol=${JSON.stringify(definition.symbol)} style={{width:'100%',height:'100%',display:'grid',placeItems:'center',padding:12}}>
    ${content}
  </div>;
}`;
}

// A definition displays its expression; only calculation operators use symbols.
export const polynomialDefinitionRender = `function render({ state, calculus }) {
  return <div data-polynomial-expression style={{width:'100%',height:'100%',padding:12}}>
    <Latex tex={calculus.functionTex(state.result)} fontSize={24}/>
  </div>;
}`;
// Recognize the preceding stock symbol renderer without overwriting custom views.
export const legacyPolynomialSymbolHashes = ["af3568ea", "941a9fc5"];
