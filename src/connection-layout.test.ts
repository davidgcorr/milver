import { expect, it } from 'vitest';
import { directionGlyphs, layoutConnections } from './connection-layout';
import { connectionPath } from './connections';
import { Position } from '@xyflow/react';
import { makeNode } from './model';
import { buildScene, collectPages, defaultExportOptions } from './export/scene';
import { learningExamples } from './learning-examples';
import { pathSpans } from './arrow-masks';

const wire = (id: string, source: string, target: string) => ({ id, source, target, sourceHandle: 'out-0', targetHandle: 'in-0' });

it('routes overlapping wires into separate lanes while keeping their ports attached', () => {
  const a = makeNode('constant', { x: 0, y: 0 }, 'a');
  const b = makeNode('gain', { x: 400, y: 0 }, 'b');
  const canvas = { nodes: [a, b], edges: [wire('one', 'a', 'b'), wire('two', 'a', 'b')] };
  const layouts = layoutConnections(canvas);
  expect(layouts.one.path).not.toBe(layouts.two.path);
  expect(layouts.one.color).not.toBe(layouts.two.color);
  for (const layout of Object.values(layouts)) {
    expect(layout.route[0]).toEqual({ x: 164, y: 58 });
    expect(layout.route.at(-1)).toEqual({ x: 400, y: 58 });
    for (let i = 1; i < layout.route.length; i++) expect(layout.route[i].x === layout.route[i - 1].x || layout.route[i].y === layout.route[i - 1].y).toBe(true);
  }
  expect(layoutConnections({ ...canvas, edges: [...canvas.edges].reverse() })).toEqual(layouts);
});

it('preserves explicit curve waypoints, colors, and the saved project', () => {
  const a = makeNode('constant', { x: 0, y: 0 }, 'a');
  const b = makeNode('gain', { x: 400, y: 0 }, 'b');
  const data = { route: 'bezier' as const, points: [{ x: 270, y: 200 }], color: '#abcdef' };
  const canvas = { nodes: [a, b], edges: [{ ...wire('one', 'a', 'b'), data }] };
  const before = JSON.stringify(canvas);
  const layout = layoutConnections(canvas).one;
  expect(layout.color).toBe('#abcdef');
  expect(layout.path).toBe(connectionPath({ sourceX: 164, sourceY: 58, targetX: 400, targetY: 58, sourcePosition: Position.Right, targetPosition: Position.Left }, data));
  expect(JSON.stringify(canvas)).toBe(before);
});

it('points along the actual path in every direction and keeps the arrow clear of the handle', () => {
  expect(directionGlyphs('M0 0L100 0').at(-1)?.d).toBe('M83 -4.5L92 0L83 4.5Z');
  expect(directionGlyphs('M100 0L0 0').at(-1)?.d).toBe('M17 4.5L8 0L17 -4.5Z');
  expect(directionGlyphs('M0 0L0 100').at(-1)?.d).toBe('M4.5 83L0 92L-4.5 83Z');
  expect(directionGlyphs('M0 100L0 0').at(-1)?.d).toBe('M-4.5 17L0 8L4.5 17Z');
  expect(directionGlyphs('M0 0L10 0')).toEqual([]);
});

it('keeps ReLU example wires out of intervening plots and exports the same routes and directions', () => {
  const diagram = learningExamples.find(example => example.id === 'ml-neuron')!.project;
  const layouts = layoutConnections(diagram);
  for (const edge of diagram.edges) {
    const points = pathSpans(layouts[edge.id].path).flat();
    for (const node of diagram.nodes.filter(node => node.id !== edge.source && node.id !== edge.target)) {
      expect(points.some(p => p.x > node.position.x && p.x < node.position.x + node.width! && p.y > node.position.y && p.y < node.position.y + node.height!)).toBe(false);
    }
  }
  const scene = buildScene(diagram, collectPages(diagram, [], 'current'), defaultExportOptions);
  expect(scene.wires.map(wire => wire.d)).toEqual(diagram.edges.map(edge => layouts[edge.id].path));
  expect(scene.body.match(/data-flow-direction="target"/g)).toHaveLength(diagram.edges.length);
});
