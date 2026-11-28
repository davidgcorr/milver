import { blockShapePath, shaped, shapePortPoint } from '@/block-shapes';
import { RoughPath } from './rough-shapes';
import {usesBlockFunctions} from '@/block-functions';
import { BlockTrail } from './block-identity';
import { blockPresentation } from '@/block-presentation';
import { RenderBoundary } from './render-boundary';
import { RoughBlockOutline, RoughContext, RoughPort } from './rough-shapes';
import { isControlled } from '@/block-code';
import { ProjectContext } from '@/project/context';
import { ValueRenderer } from './value-renderer';
import { InlineValueEditor } from './inline-value-editor';
import { PreviewContext } from './module-mask';
import { ModuleMask } from './module-mask';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Handle, NodeResizer, Position, useUpdateNodeInternals, type NodeProps } from '@xyflow/react';
import { ChevronDown, ChevronRight, GripVertical } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { type BlockNode, type Port } from '@/model';
import { portAtBorder, portOffset } from '@/ports';
import { cn } from '@/lib/utils';

const positions = { left: Position.Left, right: Position.Right, top: Position.Top, bottom: Position.Bottom };
export const BlockContext = createContext({ snapshot: () => {}, enter: (_id: string) => {}, movePort: (_nodeId: string, _portId: string, _patch: Partial<Port>) => {}, setHeader: (_id: string, _show: boolean) => {}, interact: (_id: string) => {} });
export function Block(props: NodeProps<BlockNode>) {
  return <RenderBoundary resetKey={JSON.stringify([props.id, props.data.module, props.data.render, props.data.value])}><BlockContent {...props}/></RenderBoundary>;
}
function BlockContent({ id, data, selected, width = 164, height = 116, positionAbsoluteX = 0, positionAbsoluteY = 0 }: NodeProps<BlockNode>) {
  const project = useContext(ProjectContext);
  const {enabled: rough} = useContext(RoughContext);
  const {setValue} = useContext(PreviewContext);
  const [editingValue, setEditingValue] = useState(false);
  const textEditable = data.kind === 'javascript' && ['String','Boolean','Number','Matrix','Vector','Tensor'].includes(data.recipe ?? '') && !isControlled(data, 'value');
  const runtime = project.values[id];
  const [snapGuide, setSnapGuide] = useState<{ side: Port['side']; offset: number } | null>(null);
  const [interactive, setInteractive] = useState(false);
  useEffect(() => { if (!selected) setInteractive(false); }, [selected]);
  const update = useUpdateNodeInternals();
  const block = useRef<HTMLDivElement>(null);
  const drag = useRef<DOMRect | null>(null);
  useEffect(() => {
    if (!interactive) return;
    const outside = (event: PointerEvent) => { if (event.target instanceof Node && !block.current?.contains(event.target)) setInteractive(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setInteractive(false); };
    document.addEventListener('pointerdown', outside, true);
    window.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside, true); window.removeEventListener('keydown', escape); };
  }, [interactive]);
  const { snapshot, enter, movePort, setHeader, interact } = useContext(BlockContext);
  useEffect(() => { update(id); }, [data.ports, data.visuals?.shape, width, height, id, update]);
  const beginInteraction = () => {
    if (textEditable) setEditingValue(true);
    else if (usesBlockFunctions(data)) setInteractive(true);
    else return;
    interact(id);
  };
  const visuals = data.visuals ?? {};
  const customShape = shaped(visuals.shape);
  const shapePath = customShape ? blockShapePath(visuals.shape!,width,height) : '';
  const ink = visuals.foreground ?? 'var(--primary)';
  const fill = visuals.background ?? 'var(--card)';
  const frameStyle = { borderColor: rough ? 'transparent' : visuals.strokeColor, borderWidth: visuals.strokeWidth, boxShadow: visuals.shadow === undefined && !visuals.shadowColor ? undefined : visuals.shadow === 0 ? 'none' : `0 ${(visuals.shadow ?? 2)/3}px ${visuals.shadow ?? 2}px ${visuals.shadowColor ?? '#000000'}26` };
  const parent = data.kind === 'subsystem';
  const boundary = data.kind === 'inport' || data.kind === 'outport';
  if (boundary) return <div ref={block} tabIndex={0} className={cn('interface-port-node', selected && 'is-selected')} style={{ color: ink, background: fill, opacity: visuals.opacity, ...frameStyle }} aria-label={`${data.label} · parent ${data.kind === 'inport' ? 'input' : 'output'}`}>
    <span className="interface-port-symbol">{data.kind === 'inport' ? '→' : '←'}</span><RoughBlockOutline id={id} width={28} height={28} circle strokeWidth={visuals.strokeWidth} color={visuals.strokeColor}/>
    <span className="interface-port-name">{data.label}</span>
    {data.ports.map(p => <Handle key={p.id} id={p.id} type={p.type === 'input' ? 'target' : 'source'} position={positions[p.side]} className={`compact-port-handle port-${p.type} ${rough?'sketch-port':''}`} title={`${p.name} · ${p.type}`}>{rough&&<RoughPort id={`${id}-${p.id}`}/>}</Handle>)}
  </div>;
  return <Card ref={block} tabIndex={0} onDoubleClick={event => { if (textEditable || usesBlockFunctions(data)) { event.stopPropagation(); beginInteraction(); } }} onKeyDown={event => { if (event.key === 'Enter' && event.target === event.currentTarget && (textEditable || usesBlockFunctions(data))) { event.preventDefault(); event.stopPropagation(); beginInteraction(); } }} className={cn('diagram-block', customShape && 'shaped-block', selected && 'block-selected', (interactive || editingValue) && 'block-editing', parent && 'parent-block', boundary && 'interface-block', runtime?.status === 'error' && 'runtime-block-error')} style={{ background: fill, color: ink, opacity: visuals.opacity, ...frameStyle, ...(customShape?{background:'transparent',borderWidth:0,boxShadow:'none'}:{}), borderRadius: visuals.radius, '--block-ink': ink, ...(visuals.foreground ? { '--primary': visuals.foreground, '--muted-foreground': visuals.foreground } : {}) } as React.CSSProperties}>
    {customShape ? <svg className="block-shape-outline" viewBox={`0 0 ${width} ${height}`} aria-hidden="true" style={{filter:visuals.shadow?`drop-shadow(0 ${visuals.shadow/3}px ${visuals.shadow/2}px ${visuals.shadowColor??'#000000'}26)`:undefined}}>
      {selected&&<path d={shapePath} fill="none" stroke="var(--primary)" strokeWidth={(visuals.strokeWidth??1)+5} opacity={0.15}/>}
      <path d={shapePath} fill={fill} stroke={rough?'none':visuals.strokeColor??(selected?'var(--primary)':'var(--border)')} strokeWidth={visuals.strokeWidth??1}/>
      {rough&&<RoughPath d={shapePath} id={id} color={visuals.strokeColor??'var(--primary)'} width={visuals.strokeWidth??1.2}/>}
    </svg> : <RoughBlockOutline id={id} width={width} height={height} radius={visuals.radius} strokeWidth={visuals.strokeWidth} color={visuals.strokeColor}/> }
    <NodeResizer isVisible={selected && !isControlled(data, 'width') && !isControlled(data, 'height')} minWidth={120} minHeight={90} color="var(--primary)" onResizeStart={snapshot}/>
    {!rough && (visuals.showHeader !== false ? <div className="block-type-trail" title={blockPresentation(data).trail.join(' > ')}><BlockTrail data={data}/><button type="button" className="type-collapse nodrag nopan" disabled={isControlled(data, 'visuals.showHeader')} aria-label="Collapse block type" aria-expanded="true" onClick={event => { event.stopPropagation(); setHeader(id, false); }} onDoubleClick={event => event.stopPropagation()}><ChevronDown/></button></div> : <button type="button" className="block-type-expand nodrag nopan" disabled={isControlled(data, 'visuals.showHeader')} aria-label="Show block type" aria-expanded="false" onClick={event => { event.stopPropagation(); setHeader(id, true); }} onDoubleClick={event => event.stopPropagation()}><ChevronDown/></button>)}
    {snapGuide && <div aria-hidden="true" className={`port-snap-guide ${snapGuide.side === 'left' || snapGuide.side === 'right' ? 'horizontal' : 'vertical'}`} style={snapGuide.side === 'left' || snapGuide.side === 'right' ? { top: `${snapGuide.offset * 100}%` } : { left: `${snapGuide.offset * 100}%` }}/>}

    <div className={cn("block-body", (interactive || editingValue) && "nodrag nopan")} style={{ color: ink, ...(customShape?{clipPath:`path("${shapePath}")`}:{}), visibility: visuals.showValue === false && !editingValue ? 'hidden' : undefined }}>{editingValue && <InlineValueEditor value={data.value} label={data.label} commit={value => { setValue(id,value); setEditingValue(false); }} cancel={() => setEditingValue(false)}/>} {usesBlockFunctions(data) && data.kind !== 'renderer' ? <ModuleMask id={id} block={{ ...data, state: undefined, module: undefined, render: undefined, id, width, height, position: { x: positionAbsoluteX, y: positionAbsoluteY } }} renderEnabled={data.renderEnabled} ports={data.ports} dependencies={data.dependencies} wasm={data.wasm} interactive={interactive} source={data.module} render={data.render} state={data.state} value={data.value} color={ink} background={visuals.background ?? 'transparent'}/> : data.kind === 'module' ? <span className="shared-block-symbol">{project.modules.find(m => m.id === data.projectModuleId)?.alias ?? 'Module missing'}</span> : data.operation ? <div className="shared-block-preview"><span>{data.operation.type === 'construct' ? `new ${data.operation.exportName}` : data.operation.member ?? data.operation.exportName ?? 'run()'}</span><small>{runtime?.error ?? runtime?.status ?? 'Waiting for runtime'}</small></div> : data.kind === 'renderer' ? <ValueRenderer id={id} position={{ x: positionAbsoluteX, y: positionAbsoluteY }} width={width} height={height} interactive={interactive} data={data} settings={data.renderer} color={ink} background={visuals.background ?? 'transparent'}/> : data.kind === 'python' ? <span className="block-value">Py</span> : parent ? <div className="subsystem-symbol"><span/><i/><span/><i/><span/></div> : boundary ? <span className="interface-symbol">{data.kind === 'inport' ? '↳' : '↗'}</span> : data.kind === 'scope' ? <svg width="55" height="27" viewBox="0 0 55 27"><path d="M1 20h8L17 5l10 17 10-12 8 7h9" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/></svg> : <span className="block-value">{data.kind === 'gain' ? `× ${data.value}` : data.value || 'ƒ'}</span>}</div>
    {(rough || visuals.showLabel !== false) && <div className="block-footer"><span>{data.label}</span>{parent && <Button variant="ghost" size="icon-xs" className="nodrag nopan enter-block" onClick={() => enter(id)} aria-label={`Enter ${data.label}`} title="Enter parent canvas"><ChevronRight size={13}/></Button>}</div>}
    {data.ports.map(p => {
      const fraction=portOffset(data.ports,p);
      const point=shapePortPoint(visuals.shape,width,height,p.side,fraction);
      const offset = `${fraction * 100}%`;
      const vertical = p.side === 'left' || p.side === 'right';
      return <div key={p.id} className={`port-anchor port-anchor-${p.side}`} tabIndex={0} aria-label={`${p.name} ${p.type} port`} style={customShape ? {left:point.x-(vertical?(p.side==='right'?24:12):0),top:point.y-(vertical?0:p.side==='bottom'?24:12),right:'auto',bottom:'auto'} : vertical ? { top: offset } : { left: offset }}><Handle id={p.id} type={p.type === 'input' ? 'target' : 'source'} position={positions[p.side]} style={{ left: p.side === 'right' ? 24 : 12, top: p.side === 'bottom' ? 24 : 12, right: 'auto', bottom: 'auto', transform: 'translate(-50%, -50%)' }} className={`block-port port-${p.type} ${rough?'sketch-port':''}`} title={`${p.name} · ${p.type}`}>{rough&&<RoughPort id={`${id}-${p.id}`} color={p.type==='input'?'#0284c7':'var(--block-ink,var(--primary))'}/>} {visuals.showPortLabels !== false && <span className={`port-label port-label-${p.side}`}>{p.name}</span>}</Handle><button type="button" className={`port-move port-move-${p.side} nodrag nopan`} aria-label={`Move port ${p.name}`} title={`Drag to move ${p.name} along the block border`}
        onPointerDown={event => { if (event.button !== 0) return; event.preventDefault(); event.stopPropagation(); drag.current = block.current!.getBoundingClientRect(); snapshot(); event.currentTarget.setPointerCapture(event.pointerId); }}
        onPointerMove={event => { if (!drag.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return; event.stopPropagation(); const rect = drag.current; const { snapped, side, offset } = portAtBorder(event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height, data.ports, p.id); setSnapGuide(snapped ? { side, offset: offset! } : null); movePort(id, p.id, { side, offset }); }}
        onPointerUp={event => { event.stopPropagation(); drag.current = null; setSnapGuide(null); if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }}
        onPointerCancel={() => { drag.current = null; setSnapGuide(null); }} onLostPointerCapture={() => { drag.current = null; setSnapGuide(null); }}
        onMouseDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()} onDoubleClick={event => event.stopPropagation()}
        onKeyDown={event => { const delta = { ArrowUp: -0.02, ArrowLeft: -0.02, ArrowDown: 0.02, ArrowRight: 0.02 }[event.key]; if (delta === undefined) return; event.preventDefault(); event.stopPropagation(); snapshot(); movePort(id, p.id, { offset: Math.max(0.05, Math.min(0.95, portOffset(data.ports, p) + delta)) }); }}><GripVertical/></button></div>;
    })}
  </Card>;
}
