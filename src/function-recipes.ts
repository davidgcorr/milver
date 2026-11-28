import type { JsRecipe } from "./js-recipes";
import type { PropertyField } from "./inspector-properties";

const expressionField = {
  type: "text",
  label: "f(x)",
  default: "sin(x)",
} satisfies PropertyField;
const domainFields = {
  min: { type: "number", label: "Minimum x", default: -5 },
  max: { type: "number", label: "Maximum x", default: 5 },
  samples: {
    type: "number",
    label: "Samples",
    default: 201,
    min: 2,
    max: 1000,
    step: 1,
  },
} satisfies Record<string, PropertyField>;
const declare = (fields: Record<string, PropertyField>) =>
  `// Parameter declarations belong above the calculation.\ndefineParameters(${JSON.stringify(fields, null, 2)});`;
const expressionRender = `function render({ state }) {
  return <div style={{ padding: 12, fontSize: 18 }}>f(x) = {state.result}</div>;
}`;

export const functionRecipes: Record<string, JsRecipe> = {
  FunctionDefinition: {
    parameterFields: { expression: expressionField },
    label: "Function definition",
    symbol: "f(x)",
    category: "Algebra & calculus",
    value: "",
    inputs: 0,
    outputs: 1,
    outputNames: ["expression"],
    description:
      "Define f(x) directly as a math expression, for example sin(x), x^3 - 2*x, or exp(-x^2). Connect it to Function plot, Symbolic derivative, or Function integral.",
    source: `${declare({ expression: expressionField })}

// A function is a definition, not a list of polynomial coefficients.
function run({ parameters, math }) {
  return math.simplify(parameters.expression).toString();
}`,
    render: expressionRender,
  },
  FunctionPlot: {
    parameterFields: { expression: expressionField, ...domainFields },
    label: "Plot function",
    symbol: "↗ƒ",
    category: "Algebra & calculus",
    value: "",
    inputs: 1,
    outputs: 1,
    inputNames: ["expression"],
    outputNames: ["points"],
    description:
      "Plot a math expression with labeled axes, grid, zoom, and coordinate tooltips. Use Properties to set bounds or add numeric constants such as a for a*x^2.",
    source: `${declare({ expression: expressionField, ...domainFields })}

function run({ inputs, parameters, calculus }) {
  const expression = inputs.input1 ?? parameters.expression;

  // Sampled points remain available to downstream numerical blocks.
  return calculus.sample(
    expression,
    parameters.min,
    parameters.max,
    parameters.samples,
    { ...parameters }
  );
}`,
    render: `function render({ inputs, parameters }) {
  // The plotting component handles axes, resizing, tooltips, and interaction.
  return <MathPlot
    expression={inputs.input1 ?? parameters.expression}
    constants={{ ...parameters }}
    domain={[parameters.min, parameters.max]}
  />;
}`,
  },
  SymbolicDerivative: {
    parameterFields: { expression: expressionField },
    label: "Symbolic derivative",
    symbol: "dƒ/dx",
    category: "Algebra & calculus",
    value: "",
    inputs: 1,
    outputs: 1,
    inputNames: ["expression"],
    outputNames: ["derivative expression"],
    description:
      "Differentiate a function symbolically with math.js. For example, sin(x) becomes cos(x) and x^3 becomes 3*x^2. Connect the result to Plot function or differentiate again.",
    source: `${declare({ expression: expressionField })}

function run({ inputs, parameters, math }) {
  const expression = inputs.input1 ?? parameters.expression;

  // math.js applies symbolic differentiation rules and simplifies the result.
  return math.derivative(expression, 'x').toString();
}`,
    render: `function render({ state }) {
  return <div style={{ padding: 12, fontSize: 18 }}>f′(x) = {state.result}</div>;
}`,
  },
  FunctionIntegral: {
    parameterFields: { expression: expressionField, ...domainFields },
    label: "Integrate function",
    symbol: "∫ƒ",
    category: "Algebra & calculus",
    value: "",
    inputs: 1,
    outputs: 2,
    inputNames: ["expression"],
    outputNames: ["signed area", "points"],
    description:
      "Numerical definite integration of a math expression using trapezoids. Bounds and sample count are Properties. The plot shades the signed integration region. This is numerical integration, not a symbolic antiderivative.",
    source: `${declare({ expression: expressionField, ...domainFields })}

function run({ inputs, parameters, calculus }) {
  const expression = inputs.input1 ?? parameters.expression;
  const points = calculus.sample(
    expression,
    parameters.min,
    parameters.max,
    parameters.samples,
    { ...parameters }
  );

  // Return named outputs; the runtime handles publication and rendering.
  return {
    output1: calculus.area(points),
    output2: points
  };
}`,
    render: `function render({ state }) {
  return <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
    <div style={{ flex: 1, minHeight: 110 }}>
      <MathPlot points={state.result.output2} shade />
    </div>
    <small style={{ padding: 8 }}>Signed area ≈ {state.result.output1.toPrecision(6)}</small>
  </div>;
}`,
  },
};
