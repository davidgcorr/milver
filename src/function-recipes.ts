import type { JsRecipe } from './js-recipes';
import type { PropertyField } from './inspector-properties';

const expressionField = {
  type: 'text',
  label: 'f(x)',
  default: 'sin(x)',
} satisfies PropertyField;
const domainFields = {
  min: { type: 'number', label: 'Minimum x', default: -3 },
  max: { type: 'number', label: 'Maximum x', default: 3 },
  samples: {
    type: 'number',
    label: 'Samples',
    default: 201,
    min: 2,
    max: 1000,
    step: 1,
  },
} satisfies Record<string, PropertyField>;
const declare = (fields: Record<string, PropertyField>) =>
  `// Settings are Properties, separate from the function signal.\ndefineParameters(${JSON.stringify(fields, null, 2)});`;
const formulaRender = `function render({ state, calculus }) {
  return <div style={{width:'100%',height:'100%',padding:12}}>
    <Latex tex={calculus.functionTex(state.result)} fontSize={22}/>
  </div>;
}`;
export const functionRecipes: Record<string, JsRecipe> = {
  PolynomialFunction: {
    label: 'Polynomial',
    symbol: 'P(x)',
    category: 'Algebra & calculus',
    value: '',
    inputs: 0,
    outputs: 1,
    outputNames: ['function'],
    parameterFields: {
      coefficients: {
        type: 'json',
        label: 'Coefficients [c₀, c₁, c₂, …]',
        default: [0, 0, 1],
      },
    },
    description:
      'Define a polynomial in Properties. [0,0,1] means x². The output is a function, ready for Derivative, Integral, or Plot function; no coefficient input block is needed.',
    source: `${declare({ coefficients: { type: 'json', label: 'Coefficients [c₀, c₁, c₂, …]', default: [0, 0, 1] } })}

function run({ parameters, calculus }) {
  return calculus.polynomial(parameters.coefficients);
}`,
    render: formulaRender,
  },
  FunctionDefinition: {
    label: 'Function definition',
    symbol: 'f(x)',
    category: 'Algebra & calculus',
    value: '',
    inputs: 0,
    outputs: 1,
    outputNames: ['function'],
    parameterFields: { expression: expressionField },
    description:
      'Set f(x) and its numeric constants in Properties. Outputs a portable function with its constants attached, so downstream calculus and plots use the same definition.',
    source: `${declare({ expression: expressionField })}

function run({ parameters, calculus }) {
  return calculus.defineFunction(parameters.expression, { ...parameters });
}`,
    render: formulaRender,
  },
  LatexFunction: {
    label: 'LaTeX to function',
    symbol: 'TeX→ƒ',
    category: 'Algebra & calculus',
    value: '',
    inputs: 1,
    outputs: 1,
    inputNames: ['LaTeX text'],
    outputNames: ['function'],
    parameterFields: {
      latex: {
        type: 'text',
        label: 'LaTeX function',
        default: '\\frac{x^{2}}{2}',
      },
    },
    description:
      'Parse LaTeX text into a real function signal. Supports common fractions, roots, powers, and elementary functions. Optional text input overrides the LaTeX in Properties. Unsupported commands report an error.',
    source: `${declare({ latex: { type: 'text', label: 'LaTeX function', default: '\\frac{x^{2}}{2}' } })}

function run({ inputs, parameters, calculus }) {
  return calculus.latexFunction(inputs.input1 ?? parameters.latex, { ...parameters });
}`,
    render: formulaRender,
  },
  FunctionPlot: {
    label: 'Plot function',
    symbol: '↗ƒ',
    category: 'Algebra & calculus',
    value: '',
    inputs: 1,
    outputs: 1,
    inputNames: ['function'],
    outputNames: ['points'],
    parameterFields: domainFields,
    description:
      'Connect any function, derivative, or integral. Bounds and sampling are in Properties. Function coefficients and constants belong to the upstream definition. Without a connection, previews x².',
    source: `${declare(domainFields)}

function run({ inputs, parameters, calculus }) {
  return calculus.sampleFunction(
    inputs.input1 ?? 'x^2',
    parameters.min,
    parameters.max,
    parameters.samples
  );
}`,
    render: `function render({ inputs, parameters, calculus }) {
  const definition = calculus.functionOf(inputs.input1 ?? 'x^2');
  return <MathPlot
    expression={definition.expression}
    constants={definition.constants}
    domain={[parameters.min, parameters.max]}
  />;
}`,
  },
  SymbolicDerivative: {
    label: 'Derivative',
    symbol: 'dƒ/dx',
    category: 'Algebra & calculus',
    value: '',
    inputs: 1,
    outputs: 1,
    inputNames: ['function'],
    outputNames: ['derivative function'],
    parameterFields: {
      order: {
        type: 'number',
        label: 'Derivative order',
        default: 1,
        min: 1,
        max: 4,
        step: 1,
      },
    },
    description:
      'Differentiate the connected function and output a new function. Connect it to Plot function or differentiate again. The derivative order is a Property; constants stay attached.',
    source: `${declare({ order: { type: 'number', label: 'Derivative order', default: 1, min: 1, max: 4, step: 1 } })}

function run({ inputs, parameters, calculus }) {
  return calculus.deriveFunction(inputs.input1 ?? 'x^2', parameters.order);
}`,
    render: formulaRender,
  },
  IntegralFunction: {
    label: 'Integral',
    symbol: '∫ƒ',
    category: 'Algebra & calculus',
    value: '',
    inputs: 1,
    outputs: 1,
    inputNames: ['function'],
    outputNames: ['integral function'],
    parameterFields: {
      constant: { type: 'number', label: 'Integration constant C', default: 0 },
    },
    description:
      'Compute a symbolic antiderivative F(x) + C and output it as a function for Plot function. Set C in Properties. For x², the result is x³/3 + C. Use Definite integral for a numeric area.',
    source: `${declare({ constant: { type: 'number', label: 'Integration constant C', default: 0 } })}

function run({ inputs, parameters, calculus }) {
  return calculus.integrateFunction(inputs.input1 ?? 'x^2', parameters.constant);
}`,
    render: formulaRender,
  },
  FunctionIntegral: {
    label: 'Definite integral',
    symbol: '∫aᵇ',
    category: 'Algebra & calculus',
    value: '',
    inputs: 1,
    outputs: 2,
    inputNames: ['function'],
    outputNames: ['signed area', 'points'],
    parameterFields: domainFields,
    description:
      'Find the signed area under a connected function. Integration bounds and sample count live in Properties. Outputs a number and sampled points, with a shaded plot.',
    source: `${declare(domainFields)}

function run({ inputs, parameters, calculus }) {
  return calculus.definiteIntegral(
    inputs.input1 ?? 'x^2',
    parameters.min,
    parameters.max,
    parameters.samples
  );
}`,
    render: `function render({ state }) {
  return <div style={{width:'100%',height:'100%',display:'flex',flexDirection:'column'}}>
    <div style={{flex:1,minHeight:110}}><MathPlot points={state.result.output2} shade/></div>
    <small style={{padding:8}}>Signed area ≈ {state.result.output1.toPrecision(6)}</small>
  </div>;
}`,
  },
};
