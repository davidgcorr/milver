import { jsRecipes } from './js-recipes';
import { sourceGroups } from './source-groups';

export type BlockGroup = { title: string; recipes: string[] };
export type BlockMode = {
  id: string;
  label: string;
  description: string;
  groups: BlockGroup[];
};
const data = sourceGroups.map((group) => ({
  ...group,
  recipes: [...group.recipes],
}));
const sinks = {
  title: 'Sinks',
  recipes: Object.keys(jsRecipes).filter(
    (id) => jsRecipes[id].category === 'Sinks' && id !== 'MathView',
  ),
};
const mathGroups = [
  {
    title: 'Basic math',
    recipes: ['Add', 'Subtract', 'Multiply', 'Divide', 'Power', 'Gain'],
  },
  {
    title: 'Functions & calculus',
    recipes: [
      'PolynomialFunction',
      'FunctionDefinition',
      'LatexFunction',
      'SymbolicDerivative',
      'IntegralFunction',
      'ExpressionView',
      'FunctionPlot',
      'AreaPlot',
      'FunctionIntegral',
      'SolveEquation',
    ],
  },
  {
    title: 'Linear algebra',
    recipes: [
      'MatrixDefinition',
      'MatrixProduct',
      'MatrixTransform2D',
      'MatrixTransform3D',
    ],
  },
  {
    title: 'Sampled calculus',
    recipes: [
      'Polynomial',
      'SampleFunction',
      'Derivative',
      'SampledDerivative',
      'Integral',
      'SampledIntegral',
    ],
  },
  { title: 'Math notation', recipes: ['LaTeX'] },
  {
    title: 'Vectors & tensors',
    recipes: [
      'MatMul',
      'Dot',
      'Cross',
      'Transpose',
      'Reshape',
      'TensorContract',
    ],
  },
];
const mlGroups = [
  {
    title: 'Tensor operations',
    recipes: [
      'MatMul',
      'Multiply',
      'Dot',
      'Transpose',
      'Reshape',
      'TensorContract',
    ],
  },
  {
    title: 'Activations & probabilities',
    recipes: ['ReLU', 'Sigmoid', 'Tanh', 'GELU', 'Softmax', 'MatrixActivation'],
  },
  { title: 'Learning', recipes: ['Linear', 'MeanSquaredError', 'TrainLinear'] },
  {
    title: 'Transformers',
    recipes: ['Embedding', 'Attention', 'LayerNorm', 'Add'],
  },
  { title: 'Tokenization', recipes: ['WordTokenizer', 'SubwordTokenizer'] },
];
const otherGroups = [
  { title: 'JavaScript', recipes: ['DOM', 'WebAssembly', 'Iframe'] },
  {
    title: 'Other',
    recipes: [
      'Three.js',
      'Counter',
      'Trigger',
      'MetricCard',
      'ProgressRing',
      'ActionButton',
      'InputAppearance',
      'Pulse',
      'Toggle',
      'LibraryBadge',
      'IframeMetric',
      'IframeChart',
    ],
  },
];
const common = [...data];
// Every prepared recipe is reachable in All blocks. Clock is the legacy Counter alias;
// MathView is replaced by the editor's general math-capable Viewer template.
const allGroups = [...data, ...mathGroups, ...mlGroups, ...otherGroups, sinks];
const covered = new Set(allGroups.flatMap((group) => group.recipes));
for (const [id, recipe] of Object.entries(jsRecipes)) {
  if (covered.has(id) || ['Clock', 'MathView'].includes(id)) continue;
  const group = allGroups.find((group) => group.title === recipe.category);
  if (group) group.recipes.push(id);
  else allGroups.push({ title: recipe.category, recipes: [id] });
}
// Repeated blocks retain a single definition and appear only once per mode palette.
function uniqueGroups(groups: BlockGroup[]) {
  const seen = new Set<string>();
  return groups
    .map((group) => ({
      ...group,
      recipes: group.recipes.filter((id) => {
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      }),
    }))
    .filter((group) => group.recipes.length);
}
export const blockModes: BlockMode[] = [
  {
    id: 'all',
    label: 'All blocks',
    description:
      'The complete toolkit: math, ML / AI, and other prepared blocks.',
    groups: uniqueGroups(allGroups),
  },
  {
    id: 'math',
    label: 'Math',
    description:
      'Explore functions, derivatives, shaded areas, algebra, tensors, and LaTeX notation.',
    groups: uniqueGroups([...common, ...mathGroups, sinks]),
  },
  {
    id: 'ml',
    label: 'ML / AI',
    description:
      'Start with a neuron, learn from data, then explore tokenization and transformer attention.',
    groups: uniqueGroups([...common, ...mlGroups, sinks]),
  },
  {
    id: 'other',
    label: 'Other',
    description:
      'Build interactive interfaces, embedded pages, timing controls, and 3D experiments.',
    groups: uniqueGroups([...common, ...otherGroups, sinks]),
  },
];
export const modeById = (id: string | null): BlockMode =>
  blockModes.find((mode) => mode.id === id) ?? blockModes[0];
