import { useWireDrag } from './use-wire-drag';
import { RoughContext } from './rough-shapes';
import { createContext, useContext, useId, useMemo } from 'react';
import { useReactFlow, type EdgeProps } from '@xyflow/react';
import { connectionPath, orthogonalRoute } from '@/connections';
import type { FlowSettings } from '@/model';
import { nearestSpan, wireLayers } from '@/arrow-masks';
import { directionGlyphs, type ConnectionLayout } from '@/connection-layout';
export const FlowContext = createContext<{ layouts?: Record<string, ConnectionLayout>; update: (id: string, patch: FlowSettings, remember?: boolean) => void; snapshot: () => void }>({ update: (_id: string, _patch: FlowSettings, _remember?: boolean) => {}, snapshot: () => {} });
export function FlowEdge(props: EdgeProps) {
  const { id, data } = props;
  const { enabled: rough, roughness } = useContext(RoughContext);
  const settings = (data ?? {}) as FlowSettings;
  const { update, snapshot, layouts } = useContext(FlowContext);
  const layout = layouts?.[id];
  const flow = useReactFlow();
  const path = layout?.path ?? connectionPath(props, settings);
  const route = layout?.route ?? (settings.route !== 'bezier' ? orthogonalRoute(props,settings) : []);
  const color = settings.color ?? layout?.color ?? '#3b82c4';
  const speed = settings.speed ?? 2;
  const glowId = useId().replace(/:/g, '');
  const size = settings.animationSize ?? (settings.animation === 'dash' ? 2.5 : 7);
  const mask = settings.mask ?? (rough ? 'rough' : 'plain');
  const layers = useMemo(() => wireLayers(path,mask,color,settings.width ?? 2,id,roughness), [path,mask,color,settings.width,id,roughness]);
  const drag = useWireDrag({ id, path, route, settings, update, snapshot });
  const editCurvePoint = (point: { x: number; y: number }) => {
    if (settings.route !== 'bezier') return;
    const points = [...(settings.points ?? [])];
    const nearby = points.findIndex(p => Math.hypot(p.x - point.x, p.y - point.y) * flow.getZoom() <= 14);
    if (nearby >= 0) points.splice(nearby, 1);
    else {
      if (points.length >= 100) return;
      points.splice(nearestSpan(path, point), 0, point);
    }
    update(id, { points, routePoints: undefined });
  };
  return <g className="flow-wire" style={{ color }} data-connection={id} onDoubleClick={event => {
    event.stopPropagation();
    editCurvePoint(flow.screenToFlowPosition({ x: event.clientX, y: event.clientY }));
  }}>
    <title>{layout?.label ?? `${props.source} → ${props.target}`}</title>
    <defs><filter id={glowId} x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation={size / 3}/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <path {...drag} id={id} d={path} className="flow-wire-hit nodrag nopan" fill="none" stroke="transparent" strokeWidth={20} vectorEffect="non-scaling-stroke" pointerEvents="stroke" tabIndex={0} role="button" aria-label={`Move connection: ${layout?.label ?? `${props.source} to ${props.target}`}`} aria-description="Drag the wire directly to reshape it. Horizontal sections move up and down; vertical sections move left and right. Arrow keys nudge the section under the pointer; Shift moves one pixel. Escape cancels a drag."/>
    <path className="flow-wire-halo" d={path} fill="none" stroke="var(--background)" strokeWidth={(settings.width ?? 2) + (mask === 'pipe' ? 12 : 6)} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none"/>
    <g className="flow-wire-line" pointerEvents="none" aria-hidden="true">{layers.map((layer,index) => <path key={index} {...layer} fill="none" strokeLinecap="round" strokeLinejoin="round"/>)}</g>
    <g className="flow-wire-direction" pointerEvents="none" aria-hidden="true">{directionGlyphs(path).map((glyph, index) => <path key={index} data-flow-direction={glyph.terminal ? 'target' : 'forward'} d={glyph.d} fill={glyph.terminal ? color : 'none'} stroke={color} strokeWidth={glyph.terminal ? 1 : 2} strokeLinecap="round" strokeLinejoin="round"/>)}</g>
    <g className="flow-wire-ends" pointerEvents="none" aria-hidden="true" fill="none" stroke={color} strokeWidth={2}>
      <circle cx={props.sourceX} cy={props.sourceY} r={9}/><circle cx={props.targetX} cy={props.targetY} r={10}/>
    </g>
    {settings.animation === 'dash' && <path d={path} className="flow-dashes" fill="none" stroke={color} strokeWidth={size} strokeDasharray="6 9" style={{ animationDuration: `${speed}s`, animationDirection: settings.reverse ? 'reverse' : 'normal' }} pointerEvents="none"/>}
    {(settings.animation === 'pulse' || settings.animation === 'glow') && <circle className="flow-pulse" r={size / 2} filter={settings.animation === 'glow' ? `url(#${glowId})` : undefined} fill={color} pointerEvents="none"><animateMotion dur={`${speed}s`} repeatCount="indefinite" path={path} keyPoints={settings.reverse ? '1;0' : '0;1'} keyTimes="0;1" calcMode="linear"/></circle>}
  </g>;
}
