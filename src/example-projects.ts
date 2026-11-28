import iframe from '../examples/iframe-inputs.json?raw';
import interactive from '../examples/interactive-blocks.json?raw';
import attention from '../examples/attention-step-by-step.json?raw';
import transformer from '../examples/transformer-forward.json?raw';
import dictionary from '../examples/tokenization-dictionary.json?raw';
import nanogpt from '../examples/nanogpt-characters.json?raw';
import { learningExamples } from './learning-examples';
import { parseDiagram, serializeDiagram, type Diagram } from './model';
export type ExampleProject = {id:string;json:string;description:string;mode:'math'|'ml'|'other';level:string;goal?:string;project:Diagram};
export const exampleProjects: ExampleProject[] = [
  ...learningExamples.map(({project,...example})=>({...example,json:serializeDiagram(project),project})),
  ...[
  {id:'iframe' as const,json:iframe,description:'Send slider values, colors and CSV rows into embedded pages; inspect their replies in General viewers. No reloads or external services needed.'},
  { id:'interactive' as const, json:interactive, description:'Drive JSX cards, progress rings, block properties, buttons and animation with connected inputs. Double-click blocks to use their controls.' },
  { id:'attention' as const, json:attention, description:'Text → tokens → embeddings → attention → output projection.' },
  { id:'transformer' as const, json:transformer, description:'Tokenization, embeddings, attention and a feed-forward neural network.' },
  { id:'dictionary' as const, json:dictionary, description:'Split “dictionary” into subwords, vocabulary IDs and embedding rows.' },
  { id:'nanogpt' as const, json:nanogpt, description:'Explore parent blocks for character tokenization, causal attention, MLP and decoding. Untrained teaching model.' },
].map(({json,...example})=>({...example,json,mode:(['iframe','interactive'].includes(example.id)?'other':'ml') as 'other'|'ml',level:({dictionary:'4 · Tokens and embeddings',attention:'5 · Attention',transformer:'6 · Transformer',nanogpt:'7 · Nested model',iframe:'Embedded pages',interactive:'Interactive UI'} as Record<string,string>)[example.id],project:parseDiagram(json)})),
];

export const examplesForMode = (mode:string) => exampleProjects.filter(example=>mode==='all' || example.mode===mode).sort((a,b)=>a.mode.localeCompare(b.mode) || a.level.localeCompare(b.level));
