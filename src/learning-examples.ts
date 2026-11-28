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
function operation(
  recipe: string,
  id: string,
  x: number,
  y: number,
  label: string,
) {
  const node = block(recipe, id, x, y, label);
  node.width = 150;
  node.height = 120;
  return node;
}
function expression(id: string, x: number, y: number, name: string) {
  const node = properties(block('ExpressionView', id, x, y, name), { name });
  node.width = 260;
  node.height = 130;
  return node;
}
function comparison(
  source: BlockNode,
  recipe: string,
  operationId: string,
  resultName: string,
) {
  source.position = { x: 0, y: 140 };
  source.width = 170;
  source.height = 120;
  return {
    nodes: [
      source,
      operation(
        recipe,
        operationId,
        230,
        300,
        recipe === 'IntegralFunction' ? 'Integral' : 'Derivative',
      ),
      expression('original-expression', 460, 0, 'f(x)'),
      expression('result-expression', 460, 300, resultName),
      plot('original-plot', 820, 0, 'Original function'),
      plot(`${operationId}-plot`, 820, 300, 'Result function'),
    ],
    edges: [
      edge(source.id, 'original-expression'),
      edge('original-expression', 'original-plot'),
      edge(source.id, operationId),
      edge(operationId, 'result-expression'),
      edge('result-expression', `${operationId}-plot`),
    ],
  };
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
    level: '1 · Derivative',
    description:
      'Read the original expression on the top row. The d/dx block on the bottom row computes its derivative; the next viewer shows the result, then a plot draws it.',
    goal: 'Change Polynomial coefficients in Properties. Operators are symbols; expression viewers show f(x) and f′(x); plots show their curves.',
    project: (() => {
      const workflow = comparison(
        block('PolynomialFunction', 'polynomial', 0, 0, 'Polynomial'),
        'SymbolicDerivative',
        'derivative',
        "f'(x)",
      );
      return project(
        '1. Polynomial → derivative → plots',
        workflow.nodes,
        workflow.edges,
      );
    })(),
  },
  {
    id: 'math-area',
    mode: 'math',
    level: '2 · Integral',
    description:
      'Use the same two rows: original expression and plot above; ∫, the antiderivative expression, and its plot below.',
    goal: 'For x², the result viewer shows F(x)=x³/3 + C. Change coefficients on Polynomial or C on Integral. The ∫ block stays a symbol.',
    project: (() => {
      const workflow = comparison(
        block('PolynomialFunction', 'polynomial', 0, 0, 'Polynomial'),
        'IntegralFunction',
        'integral',
        'F(x)',
      );
      return project(
        '2. Polynomial → integral → plots',
        workflow.nodes,
        workflow.edges,
      );
    })(),
  },
  {
    id: 'math-sine',
    mode: 'math',
    level: '3 · Function parameters',
    description:
      'The function source owns a in Properties. The original and derivative expressions appear only in their own viewers.',
    goal: 'Set a in a*sin(x), then compare f(x) and f′(x). The derivative is a*cos(x); both plots inherit the same a.',
    project: (() => {
      const source = properties(
        block('FunctionDefinition', 'definition', 0, 0, 'Function'),
        { expression: 'a*sin(x)', a: 2 },
      );
      const workflow = comparison(
        source,
        'SymbolicDerivative',
        'derivative',
        "f'(x)",
      );
      return project(
        '3. Function parameters → derivative → plots',
        workflow.nodes,
        workflow.edges,
      );
    })(),
  },
  {
    id: 'math-symbolic',
    mode: 'math',
    level: '4 · LaTeX input',
    description:
      'Enter LaTeX in the source’s Properties. The top viewer shows the parsed expression; the bottom viewer shows the derivative after d/dx.',
    goal: 'Try \\frac{x^{3}}{3}. The original expression is x³/3 and the derivative is x². A text input can also feed the LaTeX block.',
    project: (() => {
      const source = properties(
        block('LatexFunction', 'definition', 0, 0, 'LaTeX to function'),
        { latex: '\\frac{x^{3}}{3}' },
      );
      const workflow = comparison(
        source,
        'SymbolicDerivative',
        'derivative',
        "f'(x)",
      );
      return project(
        '4. LaTeX → function → derivative → plots',
        workflow.nodes,
        workflow.edges,
      );
    })(),
  },
  {
    id: 'math-definite',
    mode: 'math',
    level: '5 · Signed area',
    description:
      'The expression viewer shows x², the ∫ block computes the definite integral, and two separate viewers show the numeric area and shaded region.',
    goal: 'Bounds belong to Integral Properties. On [0,1], the area is approximately 1/3. The operator never displays the number or a plot.',
    project: project(
      '5. Function → definite integral → area',
      [
        operation('PolynomialFunction', 'polynomial', 0, 150, 'Polynomial'),
        expression('original-expression', 240, 150, 'f(x)'),
        properties(
          operation(
            'FunctionIntegral',
            'integral',
            600,
            150,
            'Definite integral',
          ),
          { min: 0, max: 1 },
        ),
        expression('area', 850, 0, 'A'),
        {
          ...block('AreaPlot', 'area-plot', 850, 230, 'Shaded area'),
          width: 330,
          height: 260,
        },
      ],
      [
        edge('polynomial', 'original-expression'),
        edge('original-expression', 'integral'),
        edge('integral', 'area'),
        edge('integral', 'area-plot', 1),
      ],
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
        operation('MatrixProduct', 'product', 330, 400, 'Matrix product'),
        expression('product-expression', 550, 400, 'AB'),
        matrixView(2, 'view-a', 760, 0, 'A · basis vectors and unit square'),
        matrixView(2, 'view-product', 900, 400, 'AB · composed transformation'),
      ],
      [
        edge('matrix-a', 'product'),
        edge('matrix-b', 'product', 0, 1),
        edge('matrix-a', 'view-a'),
        edge('product', 'product-expression'),
        edge('product-expression', 'view-product'),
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
        operation('MatrixProduct', 'product', 330, 400, 'Matrix product'),
        expression('product-expression', 550, 400, 'AB'),
        matrixView(3, 'view-a', 760, 0, 'A · basis vectors and unit cube'),
        matrixView(3, 'view-product', 900, 400, 'AB · drag to rotate'),
      ],
      [
        edge('matrix-a', 'product'),
        edge('matrix-b', 'product', 0, 1),
        edge('matrix-a', 'view-a'),
        edge('product', 'product-expression'),
        edge('product-expression', 'view-product'),
      ],
    ),
  },
  {
    id: 'ml-neuron',
    mode: 'ml',
    level: '1 · Start here',
    description:
      'Move the slider to compare the weighted signal before ReLU and the clipped result after it. Orange points show the actual connected values on matching axes.',
    goal: 'Before: z = 2x. After: y = max(0,z). At x = −1 the orange points are (−2,−2) and (−2,0); at x = 1 both are (2,2). Double-click the slider to interact.',
    project: project(
      '1. A single neuron',
      [
        block('Slider', 'input', 0, 60, 'Input x · double-click to slide', {
          min: -3,
          max: 3,
          step: 0.1,
          initial: -1,
        }),
        operation('Gain', 'weight', 340, 90, 'Gain'),
        operation('ReLU', 'activation', 570, 90, 'ReLU'),
        expression('output', 800, 80, 'y'),
        {
          ...properties(
            block(
              'SignalPlot',
              'before-plot',
              340,
              390,
              'Before ReLU · weighted signal',
            ),
            { curve: 'Identity' },
          ),
          width: 340,
          height: 290,
        },
        {
          ...properties(
            block(
              'SignalPlot',
              'after-plot',
              800,
              390,
              'After ReLU · negative values clipped',
            ),
            { curve: 'ReLU' },
          ),
          width: 340,
          height: 290,
        },
      ],
      [
        edge('input', 'weight'),
        edge('weight', 'activation'),
        edge('activation', 'output'),
        edge('weight', 'before-plot'),
        edge('weight', 'after-plot'),
        edge('activation', 'after-plot', 0, 1),
      ],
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
        block('Linear', 'linear', 350, 0, 'Linear projection', {
          a: [[-2], [0], [2]],
          b: [[2]],
          c: [[0]],
        }),
        operation('Sigmoid', 'probabilities', 650, 0, 'Sigmoid'),
        expression('probability-expression', 900, 0, 'p'),
        block('Matrix', 'targets', 700, 290, 'Target labels · [0,0,1]', [
          [0],
          [0],
          [1],
        ]),
        operation('MeanSquaredError', 'loss', 1250, 230, 'MSE'),
        expression('loss-expression', 1480, 230, 'Loss'),
      ],
      [
        edge('features', 'linear'),
        edge('linear', 'probabilities'),
        edge('probabilities', 'probability-expression'),
        edge('probability-expression', 'loss'),
        edge('loss', 'loss-expression'),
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
