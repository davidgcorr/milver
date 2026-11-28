import type { JsRecipe } from './js-recipes';
import type { PropertyField } from './inspector-properties';
const declare = (fields: Record<string, PropertyField>) =>
  `// Matrix settings live in Properties.\ndefineParameters(${JSON.stringify(fields, null, 2)});`;
export const algebraRecipes: Record<string, JsRecipe> = {
  MatrixDefinition: {
    label: 'Matrix definition',
    symbol: 'A',
    category: 'Linear algebra',
    inputs: 0,
    outputs: 1,
    value: '',
    outputNames: ['matrix'],
    parameterFields: {
      matrix: {
        type: 'json',
        label: 'Matrix (2×2 or 3×3)',
        default: [
          [1, 1],
          [0, 1],
        ],
      },
    },
    description:
      'Set a 2×2 or 3×3 matrix in Properties. Connect it to Matrix product or a transformation viewer. Columns describe where the basis vectors go.',
    source: `${declare({
      matrix: {
        type: 'json',
        label: 'Matrix (2×2 or 3×3)',
        default: [
          [1, 1],
          [0, 1],
        ],
      },
    })}

function run({ parameters, algebra }) {
  return algebra.matrix(parameters.matrix);
}`,
    render: `function render({ state }) { return <MathValue value={state.result} fontSize={24}/>; }`,
  },
  MatrixProduct: {
    label: 'Matrix product',
    symbol: 'AB',
    category: 'Linear algebra',
    inputs: 2,
    outputs: 1,
    value: '',
    inputNames: ['A', 'B'],
    outputNames: ['A × B'],
    description:
      'Compose two connected matrices: AB applies B first, then A. Set the matrices in their source blocks’ Properties. The output can feed a 2D or 3D transformation viewer.',
    source: `function run({ inputs, algebra }) {
  // Matrix multiplication composes transformations from right to left.
  return algebra.compose(inputs.input1 ?? [[1,1],[0,1]], inputs.input2 ?? [[0,-1],[1,0]]);
}`,
    render: `function render({ state }) { return <MathValue value={state.result} fontSize={24}/>; }`,
  },
  ...Object.fromEntries(
    ([2, 3] as const).map((dimension) => {
      const identity = Array.from({ length: dimension }, (_, row) =>
        Array.from({ length: dimension }, (_, column) =>
          row === column ? 1 : 0,
        ),
      );
      const fields = {
        progress: {
          type: 'number',
          label: 'Transformation progress',
          default: 1,
          min: 0,
          max: 1,
          step: 0.01,
        },
      } satisfies Record<string, PropertyField>;
      return [
        `MatrixTransform${dimension}D`,
        {
          label: `${dimension}D matrix view`,
          symbol: `${dimension}D`,
          category: 'Linear algebra',
          inputs: 1,
          outputs: 1,
          value: '',
          inputNames: ['matrix'],
          outputNames: ['transformation'],
          parameterFields: fields,
          description: `Visualize a ${dimension}×${dimension} matrix acting on basis vectors and a unit ${dimension === 2 ? 'square' : 'cube'}. Play or scrub the transformation; ${dimension === 3 ? 'drag to rotate the 3D view; ' : ''}the determinant shows signed ${dimension === 2 ? 'area' : 'volume'} scaling.`,
          source: `${declare(fields)}

function run({ inputs, parameters, algebra }) {
  return algebra.transformation(inputs.input1 ?? ${JSON.stringify(identity)}, ${dimension});
}`,
          render: `function render({ state, parameters }) {
  return <MatrixScene transformation={state.result} progress={parameters.progress}/>;
}`,
        },
      ];
    }),
  ),
};
