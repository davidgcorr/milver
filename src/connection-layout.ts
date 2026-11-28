import { Position } from '@xyflow/react';
import { connectionPath, orthogonalRoute, roundedRoute, simplifyOrthogonalRoute, type RoutePoint } from './connections';
import { pathSpans } from './arrow-masks';
import { shapePortPoint } from './block-shapes';
import { portOffset } from './ports';
import type { BlockNode, Canvas, FlowSettings, Port } from './model';

export type ConnectionLayout = { path: string; route: RoutePoint[]; color: string; label: string };
type Segment = [RoutePoint, RoutePoint];
type Box = { left: number; right: number; top: number; bottom: number };
const colors = ['#3b82c4', '#d68125', '#8b6bc4', '#269b88', '#d05f87', '#719431'];
const sides = { left: Position.Left, right: Position.Right, top: Position.Top, bottom: Position.Bottom };

function portPoint(node: BlockNode, port: Port) {
  const point = shapePortPoint(node.data.visuals?.shape, node.width ?? 164, node.height ?? 116, port.side, portOffset(node.data.ports, port));
  return { x: node.position.x + point.x, y: node.position.y + point.y };
}
const segments = (points: RoutePoint[]): Segment[] => points.slice(1).map((point, i) => [points[i], point]);
const length = ([a, b]: Segment) => Math.hypot(b.x - a.x, b.y - a.y);
function overlap([a, b]: Segment, [c, d]: Segment) {
  const horizontal = a.y === b.y;
  if (horizontal ? c.y !== d.y : a.x !== b.x || c.x !== d.x) return 0;
  const gap = horizontal ? Math.abs(a.y - c.y) : Math.abs(a.x - c.x);
  if (gap >= 14) return 0;
  const axis = horizontal ? 'x' : 'y';
  return (1 - gap / 14) * Math.max(0, Math.min(Math.max(a[axis], b[axis]), Math.max(c[axis], d[axis])) - Math.max(Math.min(a[axis], b[axis]), Math.min(c[axis], d[axis])));
}
function blocked([a, b]: Segment, box: Box) {
  return a.y === b.y
    ? a.y > box.top && a.y < box.bottom && Math.max(a.x, b.x) > box.left && Math.min(a.x, b.x) < box.right
    : a.x > box.left && a.x < box.right && Math.max(a.y, b.y) > box.top && Math.min(a.y, b.y) < box.bottom;
}
function simplify(points: RoutePoint[]) {
  const result: RoutePoint[] = [];
  for (const p of points) {
    const b = result.at(-1), a = result.at(-2);
    if (b && p.x === b.x && p.y === b.y) continue;
    if (a && b && ((a.x === b.x && b.x === p.x && (b.y - a.y) * (p.y - b.y) >= 0) || (a.y === b.y && b.y === p.y && (b.x - a.x) * (p.x - b.x) >= 0))) result.pop();
    result.push(p);
  }
  return result;
}
function escape(point: RoutePoint, side: Port['side']) {
  return { x: point.x + (side === 'right' ? 26 : side === 'left' ? -26 : 0), y: point.y + (side === 'bottom' ? 40 : side === 'top' ? -40 : 0) };
}

// Prefer the usual short route. When it hides behind a block or another wire,
// compare orthogonal corridors around block borders and occupied wire lanes.
// Endpoints and hand-edited routes are never moved.
export function layoutConnections(canvas: Pick<Canvas, 'nodes' | 'edges'>): Record<string, ConnectionLayout> {
  const result: Record<string, ConnectionLayout> = {};
  const nodes = new Map(canvas.nodes.map(node => [node.id, node]));
  const boxes = canvas.nodes.map(node => ({ id: node.id, left: node.position.x - 18, right: node.position.x + (node.width ?? 164) + 18, top: node.position.y - 28, bottom: node.position.y + (node.height ?? 116) + 34 }));
  const occupied: Segment[] = [];
  // Sorting keeps colors and lane choices unchanged when selection reorders edges.
  for (const [index, edge] of [...canvas.edges].sort((a, b) => a.id.localeCompare(b.id)).entries()) {
    const source = nodes.get(edge.source), target = nodes.get(edge.target);
    const out = source?.data.ports.find(port => port.id === edge.sourceHandle);
    const input = target?.data.ports.find(port => port.id === edge.targetHandle);
    if (!source || !target || !out || !input) continue;
    const a = portPoint(source, out), b = portPoint(target, input);
    const ends = { sourceX: a.x, sourceY: a.y, targetX: b.x, targetY: b.y, sourcePosition: sides[out.side], targetPosition: sides[input.side] };
    const settings = { route: edge.type === 'default' ? 'bezier' : 'smoothstep', ...edge.data } as FlowSettings;
    let route = settings.route === 'bezier' ? [] : orthogonalRoute(ends, settings);
    if (route.length && !settings.routePoints?.length && !settings.points?.length) {
      const start = escape(a, out.side), end = escape(b, input.side);
      const score = (points: RoutePoint[]) => {
        const spans = segments(points);
        return spans.reduce((sum, span, i) => sum + length(span)
          + (boxes.filter(box => !(i === 0 && box.id === source.id) && !(i === spans.length - 1 && box.id === target.id) && blocked(span, box)).length * 100000)
          + occupied.reduce((cost, other) => cost + Math.max(0, overlap(span, other) - 26) * 12, 0), points.length * 12);
      };
      let best = score(route);
      if (best > route.reduce((sum, p, i) => sum + (i ? Math.hypot(p.x - route[i - 1].x, p.y - route[i - 1].y) : 0), route.length * 12)) {
        const corridor = (values: number[], center: number) => [...new Set(values)].sort((x, y) => Math.abs(x - center) - Math.abs(y - center)).slice(0, 24);
        const xs = corridor([start.x, end.x, ...boxes.flatMap(box => [box.left, box.right]), ...occupied.flatMap(([p]) => [p.x - 14, p.x + 14])], (a.x + b.x) / 2);
        const ys = corridor([start.y, end.y, ...boxes.flatMap(box => [box.top, box.bottom]), ...occupied.flatMap(([p]) => [p.y - 14, p.y + 14])], (a.y + b.y) / 2);
        const consider = (middle: RoutePoint[]) => {
          const candidate = simplify([a, start, ...middle, end, b]);
          const cost = score(candidate);
          if (cost < best) { route = candidate; best = cost; }
        };
        for (const x of xs) consider([{ x, y: start.y }, { x, y: end.y }]);
        for (const y of ys) consider([{ x: start.x, y }, { x: end.x, y }]);
        for (const x of xs) for (const y of ys) {
          consider([{ x, y: start.y }, { x, y }, { x: end.x, y }]);
          consider([{ x: start.x, y }, { x, y }, { x, y: end.y }]);
        }
      }
    }
    route = simplifyOrthogonalRoute(route);
    const path = route.length ? roundedRoute(route) : connectionPath(ends, settings);
    occupied.push(...(route.length ? segments(route) : pathSpans(path).flatMap(segments)));
    result[edge.id] = { path, route, color: settings.color ?? colors[index % colors.length], label: `${source.data.label} · ${out.name} → ${target.data.label} · ${input.name}` };
  }
  return result;
}

// Direction is derived from the path tangent, including curves and backward wires.
// The final arrow stops before the input handle so it stays visible.
export function directionGlyphs(path: string): { d: string; terminal: boolean }[] {
  const spans = pathSpans(path).flatMap(segments).filter(segment => length(segment) > 0);
  const total = spans.reduce((sum, span) => sum + length(span), 0);
  if (total < 24) return [];
  const at = (distance: number) => {
    for (const [a, b] of spans) {
      const size = Math.hypot(b.x - a.x, b.y - a.y);
      if (distance <= size) return { x: a.x + (b.x - a.x) * distance / size, y: a.y + (b.y - a.y) * distance / size, dx: (b.x - a.x) / size, dy: (b.y - a.y) / size };
      distance -= size;
    }
    return { ...spans.at(-1)![1], dx: 1, dy: 0 };
  };
  const distances = total > 90 ? Array.from({ length: Math.max(1, Math.floor(total / 180)) }, (_, i) => (i + 1) * total / (Math.max(1, Math.floor(total / 180)) + 1)) : [];
  return [...distances, total - 8].map((distance, i) => {
    const p = at(distance), terminal = i === distances.length;
    const back = terminal ? 9 : 5, width = terminal ? 4.5 : 3.5;
    return { terminal, d: `M${p.x - p.dx * back + p.dy * width} ${p.y - p.dy * back - p.dx * width}L${p.x} ${p.y}L${p.x - p.dx * back - p.dy * width} ${p.y - p.dy * back + p.dx * width}${terminal ? 'Z' : ''}` };
  });
}
