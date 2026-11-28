import { makeJsNode } from './js-recipes';
import { withMath } from './default-libraries';
import { defaultTheme, type BlockNode, type Diagram } from './model';
import { defineInspectorProperty } from './inspector-properties';

// Small, deterministic graphs. The same editable recipes power the palette and lessons.
function block(
  recipe: string,
  id: string,
  x: number,
  y: number,
  label: string,
  value?: unknown,
): BlockNode {
  const node = makeJsNode(recipe, { x, y }, id);
  node.data.label = label;
  if (value !== undefined)
    node.data.value = typeof value === 'string' ? value : JSON.stringify(value);
  node.width = 260;
  node.height = 210;
  return node;
}
function properties(node: BlockNode, values: Record<string, unknown>) {
  for (const [name, value] of Object.entries(values)) {
    if (!node.data.propertyFields?.[name])
      Object.assign(
        node.data,
        defineInspectorProperty(node.data, name, {
          type:
            typeof value === 'number'
              ? 'number'
              : typeof value === 'boolean'
                ? 'boolean'
                : typeof value === 'string'
                  ? 'text'
                  : 'json',
          label: name,
          default: value,
        }),
      );
    node.data.parameters = { ...node.data.parameters, [name]: value as any };
  }
  return node;
}
function plot(
  id: string,
  x: number,
  y: number,
  label: string,
  min = -3,
  max = 3,
) {
  const node = properties(block('FunctionPlot', id, x, y, label), { min, max });
  node.width = 330;
  node.height = 260;
  return node;
}
function matrixView(
  dimension: 2 | 3,
  id: string,
  x: number,
  y: number,
  label: string,
) {
  const node = block(`MatrixTransform${dimension}D`, id, x, y, label);
  node.width = 350;
  node.height = 320;
  return node;
}
const edge = (source: string, target: string, output = 0, input = 0) => ({
  id: `${source}-${output}-${target}-${input}`,
  source,
  target,
  sourceHandle: `out-${output}`,
  targetHandle: `in-${input}`,
  type: 'smoothstep',
});
function project(
  name: string,
  nodes: BlockNode[],
  edges: Diagram['edges'],
): Diagram {
  return {
    version: 1,
    name,
    metadata: { author: 'Milver', createdAt: '2026-11-28T12:00:00.000Z' },
    theme: { ...defaultTheme },
    modules: withMath(),
    nodes,
    edges,
    viewport: { x: 300, y: 130, zoom: 0.7 },
  };
}
export type LearningExample = {
  id: string;
  mode: 'math' | 'ml';
  level: string;
  description: string;
  goal: string;
  project: Diagram;
};
export const learningExamples: LearningExample[] = [
  {
    id: 'math-curves',
    mode: 'math',
    level: '1 · Derivative workflow',
    description:
      'A polynomial branches into the original plot and a Derivative block, which feeds its own plot. No coefficient input block: edit the polynomial’s Properties.',
    goal: 'Select Polynomial → edit coefficients [0,0,1] → compare f(x)=x² with f′(x)=2x. Try [0,0,0,1] for x³.',
    project: project(
      '1. Polynomial → derivative → plots',
      [
        block(
          'PolynomialFunction',
          'polynomial',
          0,
          190,
          '1 · Polynomial · edit Properties',
        ),
        block('SymbolicDerivative', 'derivative', 360, 390, '2 · Derivative'),
        plot('original-plot', 760, 0, '3 · Original function f(x)'),
        plot('derivative-plot', 760, 360, '4 · Derivative f′(x)'),
      ],
      [
        edge('polynomial', 'original-plot'),
        edge('polynomial', 'derivative'),
        edge('derivative', 'derivative-plot'),
      ],
    ),
  },
  {
    id: 'math-area',
    mode: 'math',
    level: '2 · Integral workflow',
    description:
      'The same polynomial branches to its original plot and an Integral block. The integral outputs a new function, which connects to another Plot function.',
    goal: 'For x², the antiderivative is x³/3 + C. Edit coefficients on Polynomial and the integration constant on Integral.',
    project: project(
      '2. Polynomial → integral → plots',
      [
        block(
          'PolynomialFunction',
          'polynomial',
          0,
          190,
          '1 · Polynomial · x²',
        ),
        block(
          'IntegralFunction',
          'integral',
          360,
          390,
          '2 · Integral · C in Properties',
        ),
        plot('original-plot', 760, 0, '3 · Original function f(x)'),
        plot('integral-plot', 760, 360, '4 · Antiderivative F(x)'),
      ],
      [
        edge('polynomial', 'original-plot'),
        edge('polynomial', 'integral'),
        edge('integral', 'integral-plot'),
      ],
    ),
  },
  {
    id: 'math-sine',
    mode: 'math',
    level: '3 · Function parameters',
    description:
      'Define a*sin(x) with a=2 in the function’s Properties. The value of a travels with the function, so both plots and the derivative agree.',
    goal: 'Select the Function definition and change a. Its derivative is a*cos(x). No separate coefficient inputs or duplicated constants on the plots.',
    project: project(
      '3. Function parameters → derivative → plots',
      [
        properties(
          block(
            'FunctionDefinition',
            'definition',
            0,
            190,
            '1 · f(x)=a·sin(x) · Properties',
          ),
          { expression: 'a*sin(x)', a: 2 },
        ),
        block(
          'SymbolicDerivative',
          'derivative',
          360,
          390,
          '2 · Derivative carries a',
        ),
        plot('original-plot', 760, 0, '3 · f(x)', -Math.PI, Math.PI),
        plot('derivative-plot', 760, 360, '4 · f′(x)', -Math.PI, Math.PI),
      ],
      [
        edge('definition', 'original-plot'),
        edge('definition', 'derivative'),
        edge('derivative', 'derivative-plot'),
      ],
    ),
  },
  {
    id: 'math-symbolic',
    mode: 'math',
    level: '4 · LaTeX workflow',
    description:
      'A text source sends LaTeX into a parser. Its function output can be plotted and differentiated like any other function.',
    goal: 'Change the text to a fraction, root, or elementary function. The parsed LaTeX x³/3 becomes a real function; its derivative is x².',
    project: project(
      '4. LaTeX → function → derivative → plots',
      [
        block(
          'String',
          'latex-text',
          0,
          120,
          '1 · LaTeX text',
          '\\frac{x^{3}}{3}',
        ),
        block(
          'LatexFunction',
          'definition',
          330,
          200,
          '2 · Parse LaTeX to function',
        ),
        block(
          'SymbolicDerivative',
          'derivative',
          660,
          390,
          '3 · Differentiate the parsed function',
        ),
        plot('original-plot', 1030, 0, '4 · Original LaTeX function'),
        plot('derivative-plot', 1030, 360, '5 · Derivative'),
      ],
      [
        edge('latex-text', 'definition'),
        edge('definition', 'original-plot'),
        edge('definition', 'derivative'),
        edge('derivative', 'derivative-plot'),
      ],
    ),
  },
  {
    id: 'math-definite',
    mode: 'math',
    level: '5 · Signed area',
    description:
      'A polynomial feeds a definite integral with a shaded plot. Bounds and sample count are in the integral’s Properties.',
    goal: 'On [0,1], the area under x² is 1/3. 201 samples give about 0.33334. This numeric area is different from the antiderivative function in lesson 2.',
    project: project(
      '5. Function → definite integral → area',
      [
        block('PolynomialFunction', 'polynomial', 0, 40, '1 · Polynomial · x²'),
        properties(
          block(
            'FunctionIntegral',
            'integral',
            360,
            40,
            '2 · Signed area on [0,1]',
          ),
          { min: 0, max: 1 },
        ),
        block(
          'GeneralView',
          'area',
          760,
          40,
          '3 · Numeric area · compare with 1/3',
        ),
      ],
      [edge('polynomial', 'integral'), edge('integral', 'area')],
    ),
  },
  {
    id: 'algebra-2d',
    mode: 'math',
    level: '6 · 2D matrix algebra',
    description:
      'Compose a rotation and a shear, then compare the original matrix action with the composed transformation. The colored basis vectors show the matrix columns.',
    goal: 'Edit A and B in their Properties. AB applies B first, then A. Double-click a view to Play or scrub the square transformation; determinant gives signed area scaling.',
    project: project(
      '6. 2D matrices → product → animated views',
      [
        properties(
          block(
            'MatrixDefinition',
            'matrix-a',
            0,
            0,
            'A · shear · edit Properties',
          ),
          {
            matrix: [
              [1, 1],
              [0, 1],
            ],
          },
        ),
        properties(
          block(
            'MatrixDefinition',
            'matrix-b',
            0,
            330,
            'B · quarter-turn rotation',
          ),
          {
            matrix: [
              [0, -1],
              [1, 0],
            ],
          },
        ),
        block('MatrixProduct', 'product', 360, 350, 'A × B · apply B then A'),
        matrixView(2, 'view-a', 760, 0, 'A · basis vectors and unit square'),
        matrixView(2, 'view-product', 760, 400, 'AB · composed transformation'),
      ],
      [
        edge('matrix-a', 'product'),
        edge('matrix-b', 'product', 0, 1),
        edge('matrix-a', 'view-a'),
        edge('product', 'view-product'),
      ],
    ),
  },
  {
    id: 'algebra-3d',
    mode: 'math',
    level: '7 · 3D matrix algebra',
    description:
      'A 3D shear composes with a rotation and stretch. Compare the animated basis vectors and unit cubes, and drag the scene to inspect depth.',
    goal: 'The composed matrix has determinant 1.5, so it scales signed volume by 1.5. Edit the matrices in Properties, then Play the transformation or drag to orbit.',
    project: project(
      '7. 3D matrices → product → animated views',
      [
        properties(
          block('MatrixDefinition', 'matrix-a', 0, 0, 'A · 3D shear'),
          {
            matrix: [
              [1, 0.5, 0],
              [0, 1, 0],
              [0, 0, 1],
            ],
          },
        ),
        properties(
          block(
            'MatrixDefinition',
            'matrix-b',
            0,
            330,
            'B · rotation and z stretch',
          ),
          {
            matrix: [
              [0, -1, 0],
              [1, 0, 0],
              [0, 0, 1.5],
            ],
          },
        ),
        block('MatrixProduct', 'product', 360, 350, 'A × B · 3D composition'),
        matrixView(3, 'view-a', 760, 0, 'A · basis vectors and unit cube'),
        matrixView(3, 'view-product', 760, 400, 'AB · drag to rotate'),
      ],
      [
        edge('matrix-a', 'product'),
        edge('matrix-b', 'product', 0, 1),
        edge('matrix-a', 'view-a'),
        edge('product', 'view-product'),
      ],
    ),
  },
  {
    id: 'ml-neuron',
    mode: 'ml',
    level: '1 · Start here',
    description:
      'A slider drives one weighted neuron and a ReLU activation. Drag through zero to see how the activation clips negative values.',
    goal: 'With weight 2, an input of −1 produces −2 then ReLU outputs 0; input 1 produces 2.',
    project: project(
      '1. A single neuron',
      [
        block('Slider', 'input', 0, 60, 'Input x · double-click to slide', {
          min: -3,
          max: 3,
          step: 0.1,
          initial: -1,
        }),
        block('Gain', 'weight', 350, 60, 'Weight · y = 2x', '2'),
        block('ReLU', 'activation', 700, 60, 'ReLU · max(0, 2x)'),
      ],
      [edge('input', 'weight'), edge('weight', 'activation')],
    ),
  },
  {
    id: 'ml-classifier',
    mode: 'ml',
    level: '2 · Classification',
    description:
      'A batch of scalar features passes through a linear projection and sigmoid. Adjust the weights and bias, then compare probabilities with target labels using MSE.',
    goal: 'Inputs −2, 0, 2 produce probabilities near 0.018, 0.5, 0.982 for w = 2 and b = 0. This is inference with hand-set weights.',
    project: project(
      '2. A sigmoid classifier',
      [
        block('Matrix', 'features', 0, 0, 'Features · rows are samples', [
          [-2],
          [0],
          [2],
        ]),
        block('Linear', 'linear', 350, 0, 'Logits · z = 2x + 0', {
          a: [[-2], [0], [2]],
          b: [[2]],
          c: [[0]],
        }),
        block('Sigmoid', 'probabilities', 700, 0, 'Probability · sigmoid(z)'),
        block('Matrix', 'targets', 700, 290, 'Target labels · [0,0,1]', [
          [0],
          [0],
          [1],
        ]),
        block('MeanSquaredError', 'loss', 1050, 130, 'Prediction error · MSE'),
      ],
      [
        edge('features', 'linear'),
        edge('linear', 'probabilities'),
        edge('probabilities', 'loss'),
        edge('targets', 'loss', 0, 1),
      ],
    ),
  },
  {
    id: 'ml-regression',
    mode: 'ml',
    level: '3 · Learn from data',
    description:
      'Train y = wx + b from five points using explicit gradient descent. Inspect the loss curve and learned parameters. Change steps or learningRate to experiment.',
    goal: 'The data follows y = 2x + 1. After 100 steps, w is near 2, b near 1, and MSE is below 10⁻⁸.',
    project: project(
      '3. Train a linear model',
      [
        block('Matrix', 'data', 0, 140, 'Training examples · [x,y]', [
          [-2, -3],
          [-1, -1],
          [0, 1],
          [1, 3],
          [2, 5],
        ]),
        block(
          'TrainLinear',
          'train',
          370,
          140,
          'Gradient descent · inspect Code',
        ),
        block('GeneralView', 'model', 760, 0, 'Learned weight, bias, and loss'),
        block(
          'ScatterPlot',
          'predictions',
          760,
          280,
          'Learned line · predicted [x,y]',
        ),
        block('LineGraph', 'loss', 1130, 140, 'Loss decreases with updates'),
      ],
      [
        edge('data', 'train'),
        edge('train', 'model'),
        edge('train', 'predictions', 1),
        edge('train', 'loss', 2),
      ],
    ),
  },
];
