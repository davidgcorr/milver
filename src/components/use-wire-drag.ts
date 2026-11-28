import { useEffect, useRef, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { useReactFlow } from '@xyflow/react';
import { moveRouteSegment, type RoutePoint } from '@/connections';
import { nearestSpan, pathSpans } from '@/arrow-masks';
import type { FlowSettings } from '@/model';

type Options = {
  id: string;
  path: string;
  route: RoutePoint[];
  settings: FlowSettings;
  snapshot: () => void;
  update: (id: string, patch: FlowSettings, remember?: boolean) => void;
};

// The visible wire is the control. Keep the gesture's starting geometry fixed:
// moving an end segment can introduce new segments during the same drag.
export function useWireDrag({ id, path, route, settings, snapshot, update }: Options) {
  const flow = useReactFlow();
  const cleanup = useRef<(() => void) | null>(null);
  const dragged = useRef(false);
  const hoverPoint = useRef<RoutePoint | null>(null);
  const curved = settings.route === 'bezier';
  const segmentPath = route.map((point, i) => `${i ? 'L' : 'M'}${point.x} ${point.y}`).join(' ');
  const middle = pathSpans(path).flat();
  const activePoint = () => hoverPoint.current ?? middle[Math.floor(middle.length / 2)] ?? { x: 0, y: 0 };
  const segmentAt = (point: RoutePoint) => nearestSpan(segmentPath, point);
  const nearestWaypoint = (point: RoutePoint) => (settings.points ?? []).reduce((best, p, i, points) =>
    Math.hypot(p.x - point.x, p.y - point.y) < Math.hypot(points[best].x - point.x, points[best].y - point.y) ? i : best, 0);

  useEffect(() => () => cleanup.current?.(), []);

  const onPointerDown = (event: PointerEvent<SVGPathElement>) => {
    if (event.button !== 0 || event.isPrimary === false || cleanup.current) return;
    const element = event.currentTarget, pointer = event.pointerId;
    const origin = flow.screenToFlowPosition({ x: event.clientX, y: event.clientY });
    const screenOrigin = { x: event.clientX, y: event.clientY };
    const index = segmentAt(origin), a = route[index], b = route[index + 1];
    if (!curved && (!a || !b)) return;
    const horizontal = a?.y === b?.y;
    const points = [...(settings.points ?? [])];
    let pointIndex = nearestWaypoint(origin);
    const existing = points[pointIndex];
    const reuse = existing && Math.hypot(existing.x - origin.x, existing.y - origin.y) * flow.getZoom() <= 14;
    if (curved && !reuse) {
      if (points.length >= 100) return;
      pointIndex = nearestSpan(path, origin);
      points.splice(pointIndex, 0, origin);
    }
    const anchor = points[pointIndex];
    event.preventDefault();
    event.stopPropagation();
    element.focus({ preventScroll: true });
    element.setPointerCapture(pointer);
    dragged.current = false;
    let started = false;

    const move = (e: globalThis.PointerEvent) => {
      if (e.pointerId !== pointer) return;
      // A normal click still selects the connection without changing its route
      // or creating an undo entry. The threshold is in screen pixels at any zoom.
      if (!started) {
        const screenDx = e.clientX - screenOrigin.x, screenDy = e.clientY - screenOrigin.y;
        const distance = curved ? Math.hypot(screenDx, screenDy) : Math.abs(horizontal ? screenDy : screenDx);
        if (distance < 3) return;
        started = true;
        dragged.current = true;
        snapshot();
        element.dataset.dragging = 'true';
      }
      const position = flow.screenToFlowPosition({ x: e.clientX, y: e.clientY });
      const dx = position.x - origin.x, dy = position.y - origin.y;
      if (curved) {
        update(id, { points: points.map((p, i) => i === pointIndex ? { x: anchor.x + dx, y: anchor.y + dy } : p), routePoints: undefined }, false);
      } else {
        const moved = moveRouteSegment(route, index, horizontal ? a.y + dy : a.x + dx);
        update(id, { routePoints: moved.slice(1, -1), points: undefined }, false);
      }
    };
    const finish = (e: globalThis.PointerEvent) => {
      if (e.pointerId !== pointer) return;
      if (e.type === 'pointercancel' && started) update(id, { points: settings.points, routePoints: settings.routePoints }, false);
      cleanup.current?.();
    };
    const cancel = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      if (started) update(id, { points: settings.points, routePoints: settings.routePoints }, false);
      cleanup.current?.();
    };
    cleanup.current = () => {
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerup', finish);
      element.removeEventListener('pointercancel', finish);
      element.removeEventListener('lostpointercapture', finish);
      document.removeEventListener('keydown', cancel, true);
      delete element.dataset.dragging;
      cleanup.current = null;
      if (element.hasPointerCapture(pointer)) element.releasePointerCapture(pointer);
    };
    element.addEventListener('pointermove', move);
    element.addEventListener('pointerup', finish);
    element.addEventListener('pointercancel', finish);
    element.addEventListener('lostpointercapture', finish);
    document.addEventListener('keydown', cancel, true);
  };

  const onKeyDown = (event: KeyboardEvent<SVGPathElement>) => {
    if (cleanup.current) return;
    const point = activePoint();
    const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!delta) return;
    const step = event.shiftKey ? 1 : 10;
    if (curved) {
      const points = [...(settings.points ?? [])];
      const index = points.length ? nearestWaypoint(point) : 0;
      const anchor = points[index] ?? point;
      points[index] = { x: anchor.x + delta[0] * step, y: anchor.y + delta[1] * step };
      update(id, { points, routePoints: undefined });
    } else {
      const index = segmentAt(point), a = route[index], b = route[index + 1];
      if (!a || !b) return;
      const horizontal = a.y === b.y;
      const change = horizontal ? delta[1] : delta[0];
      if (!change) return;
      const moved = moveRouteSegment(route, index, (horizontal ? a.y : a.x) + change * step);
      update(id, { routePoints: moved.slice(1, -1), points: undefined });
    }
    event.preventDefault();
    event.stopPropagation();
  };

  return {
    onPointerDown,
    onKeyDown,
    onPointerMove: (event: PointerEvent<SVGPathElement>) => {
      if (cleanup.current) return;
      const point = flow.screenToFlowPosition({ x: event.clientX, y: event.clientY });
      hoverPoint.current = point;
      const index = segmentAt(point);
      event.currentTarget.style.cursor = curved ? 'move' : route[index]?.y === route[index + 1]?.y ? 'ns-resize' : 'ew-resize';
    },
    onClickCapture: (event: MouseEvent<SVGPathElement>) => {
      if (!dragged.current) return;
      dragged.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
