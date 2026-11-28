import { polynomialDefinitionRender } from './operator-presentation';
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
  ExpressionView: {
    label: 'Expression viewer',
    symbol: 'ƒ =',
    category: 'Sinks',
    value: '',
    inputs: 1,
    outputs: 1,
    inputNames: ['value or function'],
    outputNames: ['same value'],
    parameterFields: {
      name: { type: 'text', label: 'Expression name', default: '' },
      precision: {
        type: 'number',
        label: 'Precision',
        default: 4,
        min: 0,
        max: 12,
        step: 1,
      },
    },
    description:
      'Display a function expression, scalar, vector, or matrix. Values pass through unchanged, so connect Source → Operation → Expression viewer → Plot. Operations show symbols; this viewer shows their results.',
    source: `defineParameters({
  name: { type: 'text', label: 'Expression name', default: '' },
  precision: { type: 'number', label: 'Precision', default: 4, min: 0, max: 12, step: 1 }
});

function run({ inputs }) {
  // Display and forward the same signal; never recompute the upstream operation.
  return inputs.input1 ?? null;
}`,
    render: `function render({ state, parameters, calculus }) {
  const value = state.result;
  if (value?.kind === 'function' || typeof value === 'string') {
    try {
      const tex = calculus.functionTex(value, parameters.name || 'f(x)');
      return <div style={{width:'100%',height:'100%',padding:10}}><Latex tex={tex} fontSize={24}/></div>;
    } catch { /* Ordinary strings remain readable as text. */ }
  }
  return <div style={{width:'100%',height:'100%',display:'flex',alignItems:'center',gap:8,padding:10}}>
    {parameters.name && <span>{parameters.name} =</span>}
    <div style={{flex:1,height:'100%',minWidth:0}}><MathValue value={value} precision={parameters.precision} fontSize={24}/></div>
  </div>;
}`,
  },
  SignalPlot: {
    label: 'Signal comparison plot',
    symbol: 'z→y',
    category: 'Sinks',
    value: '',
    inputs: 2,
    outputs: 1,
    inputNames: ['z (before activation)', 'value'],
    outputNames: ['live point'],
    parameterFields: {
      curve: {
        type: 'select',
        label: 'Reference curve',
        default: 'Identity',
        options: ['Identity', 'ReLU'],
      },
      min: { type: 'number', label: 'Minimum axis value', default: -6 },
      max: { type: 'number', label: 'Maximum axis value', default: 6 },
    },
    description:
      'Compare a live signal with the identity or ReLU reference curve. The orange point comes from connected z and value signals; both axes use the same scale. Leave value unwired to show z before activation.',
    source: `defineParameters({
  curve: { type: 'select', label: 'Reference curve', default: 'Identity', options: ['Identity', 'ReLU'] },
  min: { type: 'number', label: 'Minimum axis value', default: -6 },
  max: { type: 'number', label: 'Maximum axis value', default: 6 }
});

function run({ inputs, parameters }) {
  const z = inputs.input1 ?? 0;
  const value = inputs.input2 ?? z;
  if (!Number.isFinite(z) || !Number.isFinite(value)) throw new Error('Connect numeric signals.');
  if (!Number.isFinite(parameters.min) || !Number.isFinite(parameters.max) || parameters.min >= parameters.max) throw new Error('Use finite minimum < maximum.');

  // The point uses real upstream values, not the reference curve calculation.
  return [z, value];
}`,
    render: `function render({ state, parameters }) {
  const isReLU = parameters.curve === 'ReLU';
  return <div style={{width:'100%',height:'100%',display:'flex',flexDirection:'column'}}>
    <div style={{flex:1,minHeight:110}}>
      <MathPlot expression={isReLU ? 'max(0,x)' : 'x'}
        domain={[parameters.min, parameters.max]} yDomain={[parameters.min, parameters.max]}
        marker={state.result} xLabel="z" yLabel={isReLU ? 'ReLU(z)' : 'z'}
        label={isReLU ? 'After ReLU' : 'Before ReLU'}/>
    </div>
    <small style={{padding:8}}>Live point: z = {Number(state.result[0].toFixed(3))} → {Number(state.result[1].toFixed(3))}</small>
  </div>;
}`,
  },
  AreaPlot: {
    label: 'Area plot',
    symbol: '▰',
    category: 'Sinks',
    value: '',
    inputs: 1,
    outputs: 1,
    inputNames: ['points'],
    outputNames: ['same points'],
    description:
      'Display a shaded area from sampled [x,y] points. Connect the points output of Definite integral. This is a viewer; the integral block only shows ∫.',
    source: `function run({ inputs }) {
  const points = inputs.input1 ?? [[0,0],[1,1]];
  if (!Array.isArray(points) || points.length < 2 || points.length > 1000 || !points.every(point => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite))) {
    throw new Error('Connect sampled [x,y] points from a function or integral.');
  }
  return points;
}`,
    render: `function render({ state }) {
  return <MathPlot points={state.result} shade label="Area plot"/>;
}`,
  },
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
    render: polynomialDefinitionRender,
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
      'Connect functions, derivatives, or integrals. Add input ports for more traces; each connected input gets its own color and label on shared axes. Unconnected inputs stay empty. Bounds and sampling are in Properties. One trace outputs its points; multiple traces output one points array per trace.',
    source: `${declare(domainFields)}

const traceColors = ['#2563eb', '#ea580c', '#8b5cf6', '#059669', '#db2777', '#0891b2'];

function run({ inputs, ports, block, parameters, calculus, setState }) {
  // Read each port once by ID; named input aliases refer to the same signal.
  const inputPorts = (block.ports ?? ports).filter(port => port.type === 'input');
  const traces = inputPorts.flatMap((port, index) => {
    const signal = inputs[port.id];
    if (signal == null || signal === '') return [];

    const definition = calculus.functionOf(signal);
    const points = calculus.sampleFunction(
      definition,
      parameters.min,
      parameters.max,
      parameters.samples
    );
    return [{
      expression: definition.expression,
      constants: definition.constants,
      points,
      label: port.name || port.variable || 'Function ' + (index + 1),
      color: traceColors[index % traceColors.length]
    }];
  });

  setState({ traces });
  // Preserve the original points output when plotting a single function.
  return traces.length <= 1 ? (traces[0]?.points ?? []) : traces.map(trace => trace.points);
}`,
    render: `function render({ state, parameters }) {
  return <MathPlot
    traces={state.traces ?? []}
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
      'Find the signed area under a connected function. Integration bounds and sample count live in Properties. Outputs a number and sampled points. Use Expression viewer for the number and Area plot for shading.',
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
