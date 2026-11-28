import { expect,it } from 'vitest';
import { area,compileFunction,differentiate,sample } from './calculus';

it('evaluates clear function definitions and differentiates non-polynomial functions symbolically',()=>{
  expect(differentiate('sin(x)')).toBe('cos(x)');
  const derivative=differentiate('x^3 + exp(x)');
  expect(compileFunction(derivative)(2)).toBeCloseTo(12+Math.exp(2));
  expect(compileFunction('a*x^2 + b',{a:2,b:1})(3)).toBe(19);
  expect(area(sample('sin(x)',0,Math.PI,501))).toBeCloseTo(2,4);
});
it('rejects non-scalar expressions and invalid or discontinuous sampling domains',()=>{
  expect(()=>compileFunction('x = 2')).toThrow('assignments');
  expect(()=>compileFunction('[1,2]')).toThrow('scalar');
  expect(()=>sample('1/x',-1,1,101)).toThrow('discontinuity');
  expect(()=>sample('sin(x)',1,0,100)).toThrow('min');
  expect(()=>sample('sqrt(x)',-1,1,101)).toThrow('finite');
});
