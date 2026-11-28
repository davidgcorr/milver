import { makeJsNode } from './js-recipes';
import { withMath } from './default-libraries';
import { defaultTheme, type BlockNode, type Diagram } from './model';

// Small, deterministic graphs. The same editable recipes power the palette and lessons.
function block(recipe:string,id:string,x:number,y:number,label:string,value?:unknown):BlockNode {
  const node=makeJsNode(recipe,{x,y},id);
  node.data.label=label;
  if(value!==undefined)node.data.value=typeof value==='string'?value:JSON.stringify(value);
  node.width=260;node.height=210;
  return node;
}
const edge=(source:string,target:string,output=0,input=0)=>({id:`${source}-${output}-${target}-${input}`,source,target,sourceHandle:`out-${output}`,targetHandle:`in-${input}`,type:'smoothstep'});
function project(name:string,nodes:BlockNode[],edges:Diagram['edges']):Diagram {
  return {version:1,name,metadata:{author:'Milver',createdAt:'2026-11-28T12:00:00.000Z'},theme:{...defaultTheme},modules:withMath(),nodes,edges,viewport:{x:300,y:130,zoom:0.7}};
}
export type LearningExample = {id:string;mode:'math'|'ml';level:string;description:string;goal:string;project:Diagram};
export const learningExamples:LearningExample[] = [
  {id:'math-curves',mode:'math',level:'1 · Start here',description:'One coefficient vector feeds a quadratic plot and its exact derivative. Change [0,0,1] to [0,0,0,1] to explore x³.',goal:'For x², the derivative is 2x. Both plots update from the same coefficients.',project:project('1. Function and derivative',[
    block('Vector','coefficients',0,140,'Edit coefficients · [c₀,c₁,c₂]',[0,0,1]),
    block('Polynomial','function',400,0,'Function · f(x) = x²',{coefficients:[0,0,1],min:-3,max:3,samples:121}),
    block('Derivative','derivative',400,290,'Derivative · f′(x) = 2x',{coefficients:[0,0,1],min:-3,max:3,samples:121}),
  ],[edge('coefficients','function'),edge('coefficients','derivative')])},
  {id:'math-area',mode:'math',level:'2 · Areas',description:'See the shaded area under x² on [0,1], with a numeric readout. Edit the integral bounds or sample count in Parameter.',goal:'The exact area is 1/3; 101 trapezoid samples give approximately 0.33335.',project:project('2. Area under a curve',[
    block('Vector','coefficients',0,50,'f(x) = x² · coefficients',[0,0,1]),
    block('Integral','integral',380,50,'Shaded integral · x² on [0,1]',{coefficients:[0,0,1],min:0,max:1,samples:101}),
    block('GeneralView','area',760,50,'Compare with exact area · 1/3'),
  ],[edge('coefficients','integral'),edge('integral','area')])},
  {id:'math-sine',mode:'math',level:'3 · General functions',description:'An editable sin(x) function feeds a numerical derivative and shaded integral. Open Code to try Math.cos(x) or another function.',goal:'From 0 to π, the derivative follows cos(x) and the signed area approaches 2.',project:project('3. Sine, slope, and area',[
    block('SampleFunction','function',0,140,'Sample sin(x) · edit f in Code',{min:0,max:Math.PI,samples:201}),
    block('SampledDerivative','derivative',400,0,'Numerical slope · approximately cos(x)'),
    block('SampledIntegral','integral',400,290,'Shaded area · approximately 2'),
    block('GeneralView','area',800,290,'Signed area · compare with 2'),
  ],[edge('function','derivative'),edge('function','integral'),edge('integral','area')])},
  {id:'math-symbolic',mode:'math',level:'4 · Symbolic functions',description:'Define sin(x) directly, differentiate it symbolically, plot both expressions, and integrate over [0,π]. Change f(x) in Properties to explore another function.',goal:'math.js turns sin(x) into cos(x). The plotting library supplies axes, tooltips, zoom, and the shaded area approaching 2.',project:project('4. Define, differentiate, and plot',[
    block('FunctionDefinition','definition',0,150,'Define f(x) in Properties'),
    block('FunctionPlot','function',370,0,'Plot f(x)'),
    block('SymbolicDerivative','derivative',370,300,'Symbolic derivative · inspect Code'),
    block('FunctionPlot','derivative-plot',740,300,'Plot f′(x)'),
    block('FunctionIntegral','integral',740,0,'Area under f(x)'),
  ].map(node=>node.data.propertyFields?.min ? {...node,data:{...node.data,parameters:{...node.data.parameters,min:0,max:Math.PI}}} : node),[
    edge('definition','function'),edge('definition','derivative'),edge('derivative','derivative-plot'),edge('definition','integral'),
  ])},
  {id:'ml-neuron',mode:'ml',level:'1 · Start here',description:'A slider drives one weighted neuron and a ReLU activation. Drag through zero to see how the activation clips negative values.',goal:'With weight 2, an input of −1 produces −2 then ReLU outputs 0; input 1 produces 2.',project:project('1. A single neuron',[
    block('Slider','input',0,60,'Input x · double-click to slide',{min:-3,max:3,step:0.1,initial:-1}),
    block('Gain','weight',350,60,'Weight · y = 2x','2'),
    block('ReLU','activation',700,60,'ReLU · max(0, 2x)'),
  ],[edge('input','weight'),edge('weight','activation')])},
  {id:'ml-classifier',mode:'ml',level:'2 · Classification',description:'A batch of scalar features passes through a linear projection and sigmoid. Adjust the weights and bias, then compare probabilities with target labels using MSE.',goal:'Inputs −2, 0, 2 produce probabilities near 0.018, 0.5, 0.982 for w = 2 and b = 0. This is inference with hand-set weights.',project:project('2. A sigmoid classifier',[
    block('Matrix','features',0,0,'Features · rows are samples',[[-2],[0],[2]]),
    block('Linear','linear',350,0,'Logits · z = 2x + 0',{a:[[-2],[0],[2]],b:[[2]],c:[[0]]}),
    block('Sigmoid','probabilities',700,0,'Probability · sigmoid(z)'),
    block('Matrix','targets',700,290,'Target labels · [0,0,1]',[[0],[0],[1]]),
    block('MeanSquaredError','loss',1050,130,'Prediction error · MSE'),
  ],[edge('features','linear'),edge('linear','probabilities'),edge('probabilities','loss'),edge('targets','loss',0,1)])},
  {id:'ml-regression',mode:'ml',level:'3 · Learn from data',description:'Train y = wx + b from five points using explicit gradient descent. Inspect the loss curve and learned parameters. Change steps or learningRate to experiment.',goal:'The data follows y = 2x + 1. After 100 steps, w is near 2, b near 1, and MSE is below 10⁻⁸.',project:project('3. Train a linear model',[
    block('Matrix','data',0,140,'Training examples · [x,y]',[[-2,-3],[-1,-1],[0,1],[1,3],[2,5]]),
    block('TrainLinear','train',370,140,'Gradient descent · inspect Code'),
    block('GeneralView','model',760,0,'Learned weight, bias, and loss'),
    block('ScatterPlot','predictions',760,280,'Learned line · predicted [x,y]'),
    block('LineGraph','loss',1130,140,'Loss decreases with updates'),
  ],[edge('data','train'),edge('train','model'),edge('train','predictions',1),edge('train','loss',2)])},
];
