import { layoutConnections } from './connection-layout';
import { modeById } from './block-modes';
import { ModeSelector } from './components/mode-selector';
import { downloadBlob } from './export/download';
import { exportProjectJson } from './export/json';
import { activeModules } from './project/schema';
import { defineInspectorProperty } from './inspector-properties';
import { flushSync } from 'react-dom';
import { installBrowserMcp } from './mcp/browser';
import { blockCommand } from './mcp/block-command';
import { validateProjectEdit } from './mcp/project-edit';
import type { EditorAdapter } from './mcp/tools';
import { McpDialog } from './components/mcp-dialog';
import { snapConnectedBlocks } from './block-snapping';
import { PaletteGlyph } from './components/palette-glyph';
import { ProjectsDialog } from './components/projects-dialog';
import { RoughContext } from './components/rough-shapes';
import { stringifySignal } from './signal-json';
import { copySelection, parseClipboard, pasteSelection, mergeClipboardLibraries, type BlockClipboard } from './clipboard';
import { exampleProjects } from './example-projects';
import { ExamplesPanel } from './components/examples-panel';
import { MyBlocks } from './components/my-blocks';
import { ResizablePanel } from './components/resizable-panel';
import { withMath } from './default-libraries';
import { controlledPaths, type ControlledPath } from './block-code';
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  ReactFlow, ReactFlowProvider, Background, BackgroundVariant, MiniMap, ConnectionLineType,
  applyNodeChanges, applyEdgeChanges, addEdge, useReactFlow,
  type Connection, type Edge, type OnNodesChange, type OnEdgesChange,
} from '@xyflow/react';
import {
  ArrowUpRight, Braces, Check, ChevronDown, ChevronRight, CircleHelp, Copy, Download, Expand,
  Eraser, FolderOpen, Grid3X3, Hand, Home, Map, Menu, Minus, MousePointer2, Network,
  Bot, Pencil, Palette, PanelRight, Pause, Play, RotateCcw, Square, StepForward, Plus, Redo2, Undo2, Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Appearance } from '@/components/appearance';
import { ExportDialog } from '@/components/export-dialog';
import { Block, BlockContext } from '@/components/block-node';
import { IconButton } from '@/components/editor-ui';
import { FlowContext, FlowEdge } from '@/components/flow-edge';
import { PreviewContext } from '@/components/module-mask';
import { previewSignals, signalsEqual, type Signals, type Signal } from '@/runtime';
import { Inspector } from '@/components/inspector';
import {
  isInterface, canvasAt, cleanEdges, defaultTheme, exampleDiagram, interfacePorts,
  makeNode, parseDiagram, serializeDiagram, templates, updateCanvas,
  type SavedBlock, type BlockData, type BlockNode, type Canvas, type Diagram, type Port, type ThemeSettings, type FlowSettings,
} from '@/model';
import { exampleLibraries, applyJsRecipe, jsRecipes } from '@/js-recipes';
import { ProjectModules } from '@/components/project-modules';
import { ProjectContext } from '@/project/context';
import { useProjectRuntime } from '@/project/use-project-runtime';
import type { NodeResult } from '@/project/engine';
import { nodeKey } from '@/project/graph';
import { exampleModuleSource, parseModules, type ProjectModule } from '@/project/schema';
import { canvasBackground, themeVariables } from '@/theme';

const nodeTypes = { block: Block };
const edgeTypes = { recipe: FlowEdge };
const storageKey = 'milver.diagram.v1';
const uiKey = 'milver.workspace.v1';
type WorkspaceUI = { library: boolean; inspector: boolean; snap: boolean; minimap: boolean };
type HistoryEntry = { json: string; path: string[] };
function load() {
  for (const key of [storageKey, 'flowbench.diagram.v1']) {
    try { const json = localStorage.getItem(key); if (json) return { document: parseDiagram(json), fit: false }; } catch { /* Keep invalid saved data untouched and try the previous format. */ }
  }
  return { document: exampleDiagram(), fit: true };
}
function loadUI(): WorkspaceUI {
  const defaults = { library: true, inspector: true, snap: true, minimap: false };
  try {
    const saved = JSON.parse(localStorage.getItem(uiKey) ?? '{}');
    return Object.fromEntries(Object.entries(defaults).map(([key, value]) => [key, typeof saved[key] === 'boolean' ? saved[key] : value])) as WorkspaceUI;
  } catch { return defaults; }
}

function Editor() {
  const [maskErrors, setMaskErrors] = useState<Record<string, string>>({});
  const reportMask = useCallback((id: string, error: string) => setMaskErrors(current => current[id] === error ? current : { ...current, [id]: error }), []);
  const [eventCounters, setEventCounters] = useState<Record<string, Record<string, number>>>({});
  const [emitted, setEmitted] = useState<Record<string, Signals>>({});
  const [initial] = useState(load);
  const [document, setDocument] = useState(initial.document);
  const [path, setPath] = useState<string[]>([]);
  const [ui, setUI] = useState(loadUI);
  const [blockMode, setBlockMode] = useState(() => { try { return modeById(localStorage.getItem('milver.block-mode.v1')); } catch { return modeById(null); } });
  const [blockSearch, setBlockSearch] = useState('');
  const libraryScrollRef = useRef<HTMLDivElement>(null);
  const [libraryTab, setLibraryTab] = useState<'blocks' | 'examples' | 'my-blocks' | 'libraries'>('blocks');
  useEffect(()=>{if(libraryScrollRef.current)libraryScrollRef.current.scrollTop=0;},[blockMode.id,libraryTab]);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [mode, setMode] = useState<'select' | 'pan'>('select');
  const [activePort, setActivePort] = useState<string | null>(null);
  const [jsonOpen, setJsonOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [json, setJson] = useState('');
  const [jsonError, setJsonError] = useState('');
  const [mcpOpen, setMcpOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [saved, setSaved] = useState(true);
  const [history, setHistory] = useState<{ past: HistoryEntry[]; future: HistoryEntry[] }>({ past: [], future: [] });
  const documentRef = useRef(document); documentRef.current = document;
  const pathRef = useRef(path); pathRef.current = path;
  const fileRef = useRef<HTMLInputElement>(null);
  const panStart = useRef<{x:number;y:number;pointer:number}|null>(null);
  useEffect(() => {
    const finishPan=(event:PointerEvent)=>{
      const start=panStart.current;if(!start||start.pointer!==event.pointerId)return;
      panStart.current=null;
      const viewport=canvasAt(documentRef.current,pathRef.current).viewport;
      if(start.x!==viewport.x||start.y!==viewport.y)setMode('select');
    };
    window.addEventListener('pointerup',finishPan);window.addEventListener('pointercancel',finishPan);
    return()=>{window.removeEventListener('pointerup',finishPan);window.removeEventListener('pointercancel',finishPan);};
  },[]);
  const flow = useReactFlow<BlockNode>();
  const canvas = canvasAt(document, path);
  const nodes = canvas.nodes; const edges = canvas.edges;
  const connectionLayouts = useMemo(() => layoutConnections({ nodes, edges }), [nodes, edges]);
  const selected = nodes.find(n => n.selected);
  const selectedEdge = edges.find(e => e.selected);
  const runtimeExternal = useMemo(() => Object.fromEntries(Object.entries(emitted).map(([id, values]) => [id, { values, events: eventCounters[id] ?? {} }])), [emitted, eventCounters]);
  const projectRuntime = useProjectRuntime(document, runtimeExternal);
  const preview = useMemo(() => projectRuntime.enabled && projectRuntime.result ? Object.fromEntries(nodes.map(n => { const value = projectRuntime.result!.nodes[nodeKey(path, n.id)]; return [n.id, { inputs: value?.inputs ?? {}, outputs: value?.outputs ?? {} }]; })) : previewSignals(canvas, Object.fromEntries(nodes.map(n => [n.id, emitted[nodeKey(path, n.id)] ?? {}]))), [canvas, emitted, projectRuntime.enabled, projectRuntime.result, path]);
  const projectValues: Record<string, NodeResult> = {};
  for (const n of nodes) { const value = projectRuntime.result?.nodes[nodeKey(path, n.id)]; if (value) projectValues[n.id] = value; }
  const emit = useCallback((id: string, port: string, value: Signal, event = false) => {
    if (!canvasAt(documentRef.current, pathRef.current).nodes.find(n => n.id === id)?.data.ports.some(p => p.id === port && p.type === 'output')) return;
    const key = nodeKey(pathRef.current, id);
    if (event) setEventCounters(current => ({ ...current, [key]: { ...current[key], [port]: (current[key]?.[port] ?? 0) + 1 } }));
    setEmitted(current => signalsEqual(current[key]?.[port], value) ? current : { ...current, [key]: { ...current[key], [port]: value } });
  }, []);
  const moduleVersions = useRef<Record<string, string>>({});
  const legacyVersions: Record<string, string> = {};
  const collectVersions = (c: Canvas, parent: string[] = []) => { for (const n of c.nodes) { if (['javascript', 'renderer'].includes(n.data.kind)) legacyVersions[nodeKey(parent, n.id)] = JSON.stringify([document.moduleSources,activeModules(document.modules ?? []), n.data.module, n.data.render, n.data.dependencies, n.data.wasm, n.data.ports.map(p => [p.id, p.type, p.variable])]); if (n.data.canvas) collectVersions(n.data.canvas, [...parent, n.id]); } };
  collectVersions(document);
  const runtimeKey = JSON.stringify(legacyVersions);
  useEffect(() => {
    const previous = moduleVersions.current; moduleVersions.current = legacyVersions;
    setEmitted(current => Object.fromEntries(Object.entries(current).filter(([id]) => legacyVersions[id] !== undefined && previous[id] === legacyVersions[id])));
    setEventCounters(current => Object.fromEntries(Object.entries(current).filter(([id]) => legacyVersions[id] !== undefined && previous[id] === legacyVersions[id])));
  }, [runtimeKey]);
  useEffect(() => {
    setUI(u => ({ ...u, inspector: !!(selected || selectedEdge), ...(selected && window.innerWidth < 700 ? { library: false } : {}) }));
    if (selected || selectedEdge) setAppearanceOpen(false);
  }, [selected?.id, selectedEdge?.id]);
  const theme = document.theme ?? defaultTheme;
  const nested = path.length > 0;
  const replace = useCallback((next: Diagram) => { documentRef.current = next; setDocument(next); }, []);
  const snapshot = useCallback(() => {
    const entry = { json: serializeDiagram(documentRef.current), path: [...pathRef.current] };
    setHistory(h => ({ past: [...h.past.slice(-49), entry], future: [] }));
  }, []);
  const editCanvas = useCallback((transform: (c: Canvas) => Canvas, remember = true) => {
    if (remember) snapshot();
    replace(updateCanvas(documentRef.current, pathRef.current, transform));
  }, [replace, snapshot]);
  const setSourceValue = useCallback((id: string, value: string) => {
    const current = canvasAt(documentRef.current, pathRef.current).nodes.find(n => n.id === id);
    if (!current || !['javascript', 'renderer'].includes(current.data.kind) || current.data.value === value) return;
    editCanvas(c => ({ ...c, nodes: c.nodes.map(n => n.id === id ? { ...n, data: { ...n.data, value } } : n) }));
  }, [editCanvas]);
  const saveBlockState = useCallback((id: string, state: Record<string, Signal>) => {
    if (signalsEqual(canvasAt(documentRef.current, pathRef.current).nodes.find(n => n.id === id)?.data.state, state)) return;
    editCanvas(c => ({ ...c, nodes: c.nodes.map(n => n.id === id && !signalsEqual(n.data.state, state) ? { ...n, data: { ...n.data, state } } : n) }), false);
  }, [editCanvas]);
  const setCodeProperty = useCallback((id: string, property: string, value: Signal) => {
    if (!controlledPaths.includes(property as ControlledPath) && !property.startsWith('propertyFields.')) return;
    const root = documentRef.current;
    const next = updateCanvas(root, pathRef.current, c => ({ ...c, nodes: c.nodes.map(n => {
      if (n.id !== id) return n;
      if (property.startsWith('propertyFields.')) {
        try { return { ...n, data: { ...n.data, ...defineInspectorProperty(n.data, property.slice(15), value) } }; }
        catch (error) { reportMask(id, error instanceof Error ? error.message : String(error)); return n; }
      }
      const controlledProperties = [...new Set([...(n.data.controlledProperties ?? []), property as ControlledPath])];
      if (property === 'width' || property === 'height') return { ...n, [property]: value, data: { ...n.data, controlledProperties } } as BlockNode;
      if (property.startsWith('visuals.')) return { ...n, data: { ...n.data, controlledProperties, visuals: { ...n.data.visuals, [property.slice(8)]: value } } } as BlockNode;
      return { ...n, data: { ...n.data, controlledProperties, [property]: value } } as BlockNode;
    }) }));
    try { parseDiagram(serializeDiagram(next)); if (serializeDiagram(next) !== serializeDiagram(root)) replace(next); }
    catch (e) { reportMask(id, e instanceof Error ? e.message : String(e)); }
  }, [replace, reportMask]);
  const notify = useCallback((message: string) => setToast(message), []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 3200); return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    setSaved(false);
    const timer = setTimeout(() => {
      try { localStorage.setItem(storageKey, serializeDiagram(document)); setSaved(true); }
      catch { notify('Could not save locally. Export JSON to keep a copy.'); }
    }, 400);
    return () => clearTimeout(timer);
  }, [document, notify]);
  useEffect(() => { try { localStorage.setItem(uiKey, JSON.stringify(ui)); } catch { /* Workspace preferences are optional. */ } }, [ui]);
  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.toggle('dark', theme.mode === 'dark');
    for (const [key, value] of Object.entries(themeVariables(theme))) root.style.setProperty(key, value);
    root.style.colorScheme = theme.mode;
  }, [theme]);

  const restore = (entry: HistoryEntry) => {
    const next = parseDiagram(entry.json); let nextPath = entry.path;
    try { canvasAt(next, nextPath); } catch { nextPath = []; }
    setPath(nextPath); pathRef.current = nextPath; replace(next); setActivePort(null);
  };
  const undo = () => {
    if (!history.past.length) return;
    const last = history.past.at(-1)!;
    setHistory(h => ({ past: h.past.slice(0, -1), future: [{ json: serializeDiagram(documentRef.current), path: [...path] }, ...h.future] }));
    restore(last);
  };
  const redo = () => {
    if (!history.future.length) return;
    const next = history.future[0];
    setHistory(h => ({ past: [...h.past, { json: serializeDiagram(documentRef.current), path: [...path] }], future: h.future.slice(1) }));
    restore(next);
  };
  const goTo = (nextPath: string[]) => {
    // Viewports are stored per canvas; opening another level restores its own view.
    canvasAt(documentRef.current, nextPath);
    setPath(nextPath); pathRef.current = nextPath; setActivePort(null);
  };
  const enter = (id: string) => {
    if (nodes.find(n => n.id === id)?.data.canvas) {
      if (path.length >= 16) { notify('Maximum nesting depth is 16.'); return; }
      goTo([...path, id]);
    }
  };
  const onNodesChange: OnNodesChange<BlockNode> = useCallback(changes => {
    if (changes.some(c => c.type === 'position' && c.dragging)) setUI(u => u.inspector ? { ...u, inspector: false } : u);
    editCanvas(c => {
      const nodes=applyNodeChanges(changes,c.nodes);
      const moving=new Set(changes.flatMap(change=>change.type === 'position' && change.position ? [change.id] : []));
      return { ...c, nodes: ui.snap && moving.size ? snapConnectedBlocks(nodes,c.edges,moving,12/flow.getZoom()) : nodes };
    }, changes.some(c => c.type === 'remove'));
  }, [editCanvas,ui.snap,flow]);
  const onEdgesChange: OnEdgesChange = useCallback(changes => {
    editCanvas(c => ({ ...c, edges: applyEdgeChanges(changes, c.edges) }), changes.some(c => c.type === 'remove'));
  }, [editCanvas]);
  const validConnection = (connection: Connection | Edge) => {
    const c = canvasAt(documentRef.current, pathRef.current);
    return connection.source !== connection.target &&
      !!c.nodes.find(n => n.id === connection.source)?.data.ports.some(p => p.id === connection.sourceHandle && p.type === 'output') &&
      !!c.nodes.find(n => n.id === connection.target)?.data.ports.some(p => p.id === connection.targetHandle && p.type === 'input') &&
      !c.edges.some(e => e.target === connection.target && e.targetHandle === connection.targetHandle);
  };
  const connect = (connection: Connection) => {
    if (validConnection(connection)) editCanvas(c => ({ ...c, edges: addEdge({ ...connection, type: 'smoothstep' }, c.edges) }));
  };
  const availableTemplates = templates.filter(t => !['python', 'scope'].includes(t.kind)).filter(t => nested || t.kind !== 'inport' && t.kind !== 'outport');
  const paletteCategories = [
    ...blockMode.groups.map(group => ({
      title:group.title,
      items:group.recipes.filter(id=>jsRecipes[id]).map(recipe => {
        const definition=jsRecipes[recipe];
        return {...templates.find(t=>t.kind==='javascript')!,label:definition.label,symbol:definition.symbol,
          inputs:definition.inputs,outputs:definition.outputs,description:`${definition.label} · JavaScript`,
          explanation:definition.description ?? '',recipe};
      }).concat(availableTemplates.filter(t=>group.title==='Sinks' && t.kind==='renderer').map(t=>({...t,explanation:t.description,recipe:''}))),
    })),
    {title:'Structure',items:availableTemplates.filter(t=>['subsystem','inport','outport'].includes(t.kind)).map(t=>({...t,explanation:t.description,recipe:''}))},
  ].map(category=>({...category,items:category.items.filter(item=>
    `${item.label} ${item.explanation} ${category.title}`.toLowerCase().includes(blockSearch.trim().toLowerCase())
  )})).filter(category=>category.items.length);
  const addBlock = (kind: string, point?: { x: number; y: number }, recipe?: string) => {
    if (kind === 'module') { createProjectModule(); return; }
    if (!nested && (kind === 'inport' || kind === 'outport')) return;
    if (kind === 'subsystem' && path.length >= 16) { notify('Maximum nesting depth is 16.'); return; }
    const center = flow.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
    let node = makeNode(kind, point ?? { x: center.x - 82, y: center.y - 58 });
    if (recipe && recipe in jsRecipes) node = applyJsRecipe(node, recipe);
    if (ui.snap) node.position = { x: Math.round(node.position.x / 20) * 20, y: Math.round(node.position.y / 20) * 20 };
    if (node.data.canvas) {
      // Center a freshly created subsystem's internal graph without changing later saved views.
      node.data.canvas.viewport = { x: window.innerWidth / 2 - 362, y: window.innerHeight / 2 - 158, zoom: 1 };
    }
    snapshot();
    const library = exampleLibraries[recipe as keyof typeof exampleLibraries];
    const root = documentRef.current;
    const modules = recipe && (jsRecipes[recipe]?.category === 'Operators' || ['Number', 'Vector', 'Matrix', 'Tensor'].includes(recipe)) ? withMath(root.modules) : library && !root.modules?.some(m => m.alias === library.alias)
      ? [...(root.modules ?? []), { id: crypto.randomUUID(), ...library }] : root.modules;
    replace(updateCanvas({ ...root, ...(modules ? { modules } : {}) }, pathRef.current, c => ({ ...c, nodes: [...c.nodes.map(n => ({ ...n, selected: false })), { ...node, selected: true }] })));
  };
  const addProjectBlock = (node: BlockNode) => {
    const center = flow.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
    node.position = { x: center.x - (node.width ?? 164) / 2, y: center.y - (node.height ?? 116) / 2 };
    editCanvas(c => ({ ...c, nodes: [...c.nodes.map(n => ({ ...n, selected: false })), { ...node, selected: true }] }));
  };
  const saveBlock = (node: BlockNode) => {
    const root = documentRef.current;
    if ((root.myBlocks?.length ?? 0) >= 128) { notify('My Blocks is full (128 blocks).'); return; }
    const saved: SavedBlock = { id: crypto.randomUUID(), name: (node.data.label || 'Untitled block').slice(0, 128), width: node.width ?? 240, height: node.height ?? 190, data: structuredClone(node.data), modules: structuredClone(root.modules ?? []) };
    snapshot(); replace({ ...root, myBlocks: [...(root.myBlocks ?? []), saved] }); notify('Saved to My Blocks');
  };
  const insertSavedBlock = (saved: SavedBlock, position?: { x: number; y: number }) => {
    const root = documentRef.current, modules = [...(root.modules ?? [])];
    for (const module of saved.modules ?? []) {
      const existing = modules.find(m => m.alias === module.alias);
      if (existing && JSON.stringify({ ...existing, id: '' }) !== JSON.stringify({ ...module, id: '' })) { notify(`Library alias ${module.alias} conflicts with the saved block. Rename it in Libraries first.`); return; }
      if (!existing) modules.push({ ...module, id: modules.some(m => m.id === module.id) ? crypto.randomUUID() : module.id });
    }
    const point = flow.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
    const node: BlockNode = { id: crypto.randomUUID(), type: 'block', position: position ?? { x: point.x - saved.width / 2, y: point.y - saved.height / 2 }, width: saved.width, height: saved.height, data: structuredClone(saved.data), selected: true };
    if (ui.snap) node.position = { x: Math.round(node.position.x / 20) * 20, y: Math.round(node.position.y / 20) * 20 };
    try { parseModules(modules); } catch (error) { notify(String(error)); return; }
    snapshot(); replace(updateCanvas({ ...root, modules }, pathRef.current, c => ({ ...c, nodes: [...c.nodes.map(n => ({ ...n, selected: false })), node] })));
  };
  const createProjectModule = (source = exampleModuleSource, filename = 'math', url?: string) => {
    const root = documentRef.current, modules = root.modules ?? [];
    let alias = filename.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9_$]/g, '_') || 'module';
    if (!/^[A-Za-z_$]/.test(alias) || ['__proto__', 'constructor', 'prototype'].includes(alias)) alias = `module_${alias}`;
    alias = alias.slice(0, 55); const base = alias; let index = 1; while (modules.some(m => m.alias === alias)) alias = `${base}_${index++}`;
    const module: ProjectModule = { id: crypto.randomUUID(), alias, ...(/\.m?js$/.test(filename) ? { filename } : {}), ...(url ? { url } : { source }) };
    parseModules([...modules, module]); snapshot();
    replace({ ...root, modules: [...modules, module] });
  };
  const updateProjectModule = (module: ProjectModule) => { const modules = (documentRef.current.modules ?? []).map(m => m.id === module.id ? module : m); parseModules(modules); snapshot(); replace({ ...documentRef.current, modules }); };
  const removeProjectModule = (id: string) => { snapshot(); replace({ ...documentRef.current, modules: documentRef.current.modules?.filter(m => m.id !== id) }); };
  const onDrop = (event: DragEvent) => {
    const savedId = event.dataTransfer.getData('application/milver-saved-block');
    if (savedId) { event.preventDefault(); const saved=documentRef.current.myBlocks?.find(block=>block.id===savedId); if(saved)insertSavedBlock(saved,flow.screenToFlowPosition({x:event.clientX,y:event.clientY})); return; }
    event.preventDefault(); const kind = event.dataTransfer.getData('application/milver') || event.dataTransfer.getData('application/flowbench');
    if (availableTemplates.some(t => t.kind === kind)) addBlock(kind, flow.screenToFlowPosition({ x: event.clientX, y: event.clientY }), event.dataTransfer.getData('application/milver-recipe'));
  };
  const updateEdge = (id: string, patch: FlowSettings, remember = true) => editCanvas(c => ({ ...c, edges: c.edges.map(e => e.id === id ? { ...e, data: { ...e.data, ...patch } } : e) }), remember);
  const updateBlock = (patch: Partial<BlockData>) => {
    if (!selected) return;
    editCanvas(c => ({ ...c, nodes: c.nodes.map(n => n.id === selected.id ? { ...n, data: { ...n.data, ...patch } } : n) }));
  };
  const resize = (dimension: 'width' | 'height', value: number) => {
    if (!selected || value < (isInterface(selected) ? 24 : dimension === 'width' ? 120 : 90) || value > 2000) return;
    editCanvas(c => ({ ...c, nodes: c.nodes.map(n => n.id === selected.id ? { ...n, [dimension]: value } : n) }));
  };
  const mutateSelectedPorts = (transform: (n: BlockNode) => BlockNode) => {
    if (selected) editCanvas(c => ({ ...c, nodes: c.nodes.map(n => n.id === selected.id ? transform(n) : n) }));
  };
  const changePort = (n: BlockNode, id: string, patch: Partial<Port>): BlockNode => {
    if (n.data.canvas) {
      const child = { ...n.data.canvas, nodes: n.data.canvas.nodes.map(b => b.id === id ? { ...b, data: { ...b.data, ...(patch.name !== undefined ? { label: patch.name } : {}), ...(patch.side ? { exposedSide: patch.side } : {}), ...(patch.offset !== undefined ? { exposedOffset: patch.offset } : {}) } } : b) };
      return { ...n, data: { ...n.data, canvas: child, ports: interfacePorts(child) } };
    }
    return { ...n, data: { ...n.data, ports: n.data.ports.map(p => p.id === id ? { ...p, ...patch } : p) } };
  };
  const updatePort = (id: string, patch: Partial<Port>) => mutateSelectedPorts(n => changePort(n, id, patch));
  const movePort = (nodeId: string, portId: string, patch: Partial<Port>) => editCanvas(c => ({ ...c, nodes: c.nodes.map(n => n.id === nodeId ? changePort(n, portId, patch) : n) }), false);
  const removePort = (id: string) => mutateSelectedPorts(n => {
    if (n.data.canvas) {
      const child = cleanEdges({ ...n.data.canvas, nodes: n.data.canvas.nodes.filter(b => b.id !== id) });
      return { ...n, data: { ...n.data, canvas: child, ports: interfacePorts(child) } };
    }
    return { ...n, data: { ...n.data, ports: n.data.ports.filter(p => p.id !== id) } };
  });
  const addPort = (type: Port['type']) => {
    const id = crypto.randomUUID();
    mutateSelectedPorts(n => {
      if (n.data.canvas) {
        const existing = n.data.canvas.nodes.filter(b => b.data.kind === (type === 'input' ? 'inport' : 'outport')).length;
        const boundary = makeNode(type === 'input' ? 'inport' : 'outport', { x: type === 'input' ? 0 : 560, y: 100 + existing * 160 }, id);
        boundary.data.label = `${type === 'input' ? 'Input' : 'Output'} ${existing + 1}`;
        const child = { ...n.data.canvas, nodes: [...n.data.canvas.nodes, boundary] };
        return { ...n, data: { ...n.data, canvas: child, ports: interfacePorts(child) } };
      }
      return { ...n, data: { ...n.data, ports: [...n.data.ports, { id, name: type === 'input' ? 'in' : 'out', type, side: type === 'input' ? 'left' : 'right' }] } };
    });
    setActivePort(id);
  };
  const blockClipboard = useRef<BlockClipboard | undefined>(undefined);
  const pasteCount = useRef(0);
  const copyBlocks = () => {
    const payload = copySelection(canvasAt(documentRef.current, pathRef.current), documentRef.current.modules ?? []);
    if (!payload) return;
    blockClipboard.current = payload; pasteCount.current = 0;
    void navigator.clipboard?.writeText(stringifySignal(payload)).catch(() => {});
    notify(`Copied ${payload.canvas.nodes.length} block${payload.canvas.nodes.length === 1 ? '' : 's'}`);
  };
  const pasteBlocks = async () => {
    let payload = blockClipboard.current;
    try { const text = await navigator.clipboard?.readText(); if (text) payload = parseClipboard(text); } catch { /* The in-app clipboard also works when browser access is unavailable. */ }
    if (!payload) return;
    try {
      const root = documentRef.current, modules = mergeClipboardLibraries(root.modules ?? [], payload.modules);
      const next = updateCanvas({ ...root, modules }, pathRef.current, c => pasteSelection(c, payload!, 40 * ++pasteCount.current));
      parseDiagram(serializeDiagram(next)); snapshot(); replace(next); notify('Blocks pasted');
    } catch (error) { notify(String(error)); }
  };
  const duplicate = () => {
    if (!selected) return;
    const copy = structuredClone(selected); copy.id = crypto.randomUUID(); copy.position = { x: copy.position.x + 40, y: copy.position.y + 40 };
    editCanvas(c => ({ ...c, nodes: [...c.nodes.map(n => ({ ...n, selected: false })), copy] }));
  };
  const deleteSelection = () => {
    const ids = new Set(nodes.filter(n => n.selected).map(n => n.id));
    if (!ids.size && !edges.some(e => e.selected)) return;
    editCanvas(c => ({ ...c, nodes: c.nodes.filter(n => !ids.has(n.id)), edges: c.edges.filter(e => !e.selected) }));
  };
  const updateTheme = (patch: Partial<ThemeSettings>) => {
    snapshot(); replace({ ...documentRef.current, theme: { ...(documentRef.current.theme ?? defaultTheme), ...patch } });
  };
  const exportJson = async () => {
    notify('Preparing complete JSON backup…');
    try {
      const json=await exportProjectJson(documentRef.current);
      downloadBlob(new Blob([json],{type:'application/json'}),`${documentRef.current.name.trim().replace(/[^a-z0-9_-]+/gi,'-').toLowerCase()||'milver'}.json`);
      notify('Complete project JSON exported');
    } catch(error) { notify(error instanceof Error?error.message:'JSON export failed'); }
  };
  const importJson = (text: string) => {
    try { const next = parseDiagram(text); snapshot(); goTo([]); replace(next); setJsonOpen(false); setJsonError(''); notify('Diagram imported'); }
    catch (error) { setJsonError(error instanceof Error ? error.message : 'Invalid JSON'); }
  };
  const openJson = async () => {
    notify('Preparing complete project JSON…');
    try { const json=await exportProjectJson(documentRef.current);setJson(json);setJsonError('');setJsonOpen(true); }
    catch(error){notify(error instanceof Error?error.message:'Could not prepare JSON');}
  };
  const openLibrary = () => setUI(u => ({ ...u, library: !u.library, ...(window.innerWidth < 700 && !u.library ? { inspector: false } : {}) }));
  const openInspector = () => { setAppearanceOpen(false); setUI(u => ({ ...u, inspector: !u.inspector, ...(window.innerWidth < 700 && !u.inspector ? { library: false } : {}) })); };
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).closest('input, textarea, select, [contenteditable="true"], [role="dialog"], [role="listbox"], [role="slider"]') || jsonOpen || helpOpen || exportOpen) return;
      const mod = event.metaKey || event.ctrlKey; const key = event.key.toLowerCase();
      if (mod && key === 'z') { event.preventDefault(); event.shiftKey ? redo() : undo(); }
      if (mod && key === 'c') { event.preventDefault(); copyBlocks(); }
      if (mod && key === 'v') { event.preventDefault(); void pasteBlocks(); }
      if (mod && key === 'd') { event.preventDefault(); duplicate(); }
      if (mod && key === 's') { event.preventDefault(); exportJson(); }
      if (!mod && key === 'v') setMode('select');
      if (!mod && key === 'h') setMode('pan');
      if (key === 'delete' || key === 'backspace') { event.preventDefault(); deleteSelection(); }
      if (!mod && key === '1') void flow.fitView({ padding: 0.35, maxZoom: 1, duration: 200 });
      if (!mod && key === 'escape' && nested) goTo(path.slice(0, -1));
    };
    window.addEventListener('keydown', keydown); return () => window.removeEventListener('keydown', keydown);
  });
  const crumbs: { label: string; path: string[] }[] = [];
  for (let index = 0; index < path.length; index++) {
    const parent = canvasAt(document, path.slice(0, index)).nodes.find(n => n.id === path[index]);
    crumbs.push({ label: parent?.data.label ?? 'Parent block', path: path.slice(0, index + 1) });
  }

  const mcpApi = useRef<EditorAdapter | null>(null);
  mcpApi.current = {
    getProject: () => documentRef.current,
    getPath: () => pathRef.current,
    commit: candidate => { const next=validateProjectEdit(candidate);flushSync(()=>{snapshot();try{canvasAt(next,pathRef.current);}catch{goTo([]);}replace(next);}); },
    navigate: nextPath => { flushSync(()=>goTo(nextPath)); },
    inspect: () => ({ path:pathRef.current, name:documentRef.current.name, selectedNodes:canvasAt(documentRef.current,pathRef.current).nodes.filter(node=>node.selected).map(node=>node.id), selectedEdges:canvasAt(documentRef.current,pathRef.current).edges.filter(edge=>edge.selected).map(edge=>edge.id), workspace:{...ui,mode,blockMode:blockMode.id,libraryTab,activePort,appearance:appearanceOpen,projects:projectsOpen,export:exportOpen,json:jsonOpen,help:helpOpen,mcp:mcpOpen}, preview, errors:maskErrors, history:{undo:history.past.length,redo:history.future.length}, runtime:{enabled:projectRuntime.enabled,live:projectRuntime.live,busy:projectRuntime.busy,error:projectRuntime.error} }),
    select: (nodeIds,edgeIds) => { const current=canvasAt(documentRef.current,pathRef.current);if(nodeIds.some(id=>!current.nodes.some(node=>node.id===id))||edgeIds.some(id=>!current.edges.some(edge=>edge.id===id)))throw new Error('Selection IDs are not on the current canvas.');flushSync(()=>editCanvas(canvas=>({...canvas,nodes:canvas.nodes.map(node=>({...node,selected:nodeIds.includes(node.id)})),edges:canvas.edges.map(edge=>({...edge,selected:edgeIds.includes(edge.id)}))}),false)); },
    history: action => { flushSync(()=>action==='undo'?undo():redo()); },
    workspace: patch => {
      flushSync(()=>{
        setUI(current=>({...current,...Object.fromEntries(Object.entries(patch).filter(([key])=>['library','inspector','snap','minimap'].includes(key)))}));
        if(patch.libraryTab)setLibraryTab(patch.libraryTab as typeof libraryTab);
        if(patch.mode)setMode(patch.mode as typeof mode);
        if(typeof patch.appearance==='boolean')setAppearanceOpen(patch.appearance);
        if(typeof patch.projects==='boolean')setProjectsOpen(patch.projects);
        if(typeof patch.export==='boolean')setExportOpen(patch.export);
        if(typeof patch.help==='boolean')setHelpOpen(patch.help);
        if(typeof patch.mcp==='boolean')setMcpOpen(patch.mcp);
        if(typeof patch.json==='boolean'){if(patch.json)openJson();else setJsonOpen(false);}
        if(patch.viewport)editCanvas(canvas=>({...canvas,viewport:patch.viewport as Canvas['viewport']}),false);
      });
      if(patch.fit)void flow.fitView({padding:.35,maxZoom:1});
      if(patch.inspectorTab){const tab=window.document.getElementById('tab-'+patch.inspectorTab);if(!tab)throw new Error('Select a block to open its inspector first.');flushSync(()=>(tab as HTMLElement).click());}
      if(patch.inspectorWidth){if(!window.document.querySelector('.resizable-inspector'))throw new Error('Inspector must be open.');flushSync(()=>window.dispatchEvent(new CustomEvent('milver-inspector-width',{detail:patch.inspectorWidth})));}
    },
    runtime: action => {if(action==='inspect')return {enabled:projectRuntime.enabled,live:projectRuntime.live,busy:projectRuntime.busy,error:projectRuntime.error,result:projectRuntime.result};flushSync(()=>{if(action==='run')projectRuntime.setLive(true);if(action==='pause')projectRuntime.setLive(false);if(action==='step')projectRuntime.step();if(action==='stop')projectRuntime.stop();if(action==='reset')projectRuntime.reset();});return {ok:true};},
    blockCommand,
    get storage(){return window.localStorage;},
    uiRoot: () => window.document,
  };
  useEffect(()=>{
    const adapter=new Proxy({} as EditorAdapter,{get:(_target,key)=>Reflect.get(mcpApi.current!,key)});
    const bridge=installBrowserMcp(adapter);return()=>bridge.dispose();
  },[]);

  return <TooltipProvider delayDuration={250}><RoughContext.Provider value={{ enabled: theme.rough === true, roughness: theme.roughness ?? 1, radius: Math.max(0, theme.radius - 1) }}><ProjectContext.Provider value={{ myBlocks: document.myBlocks ?? [], saveBlock, insertSavedBlock, openProject: next => { snapshot(); goTo([]); replace(next); }, removeSavedBlock: id => { snapshot(); replace({ ...documentRef.current, myBlocks: documentRef.current.myBlocks?.filter(b => b.id !== id) }); }, moduleSources:document.moduleSources, modules: document.modules ?? [], catalog: projectRuntime.result?.catalog ?? [], values: projectValues, loadExample: id => { const example=exampleProjects.find(example=>example.id===(id ?? 'transformer')); if (!example) return; snapshot(); goTo([]); replace(parseDiagram(example.json)); if(window.innerWidth<700)setUI(u=>({...u,library:false})); setTimeout(()=>void flow.fitView({padding:{left:window.innerWidth>=700&&ui.library?'300px':'30px',right:'35px',top:'100px',bottom:'90px'},maxZoom:1,duration:150}),50); }, createModule: createProjectModule, updateModule: updateProjectModule, removeModule: removeProjectModule, addBlock: addProjectBlock }}><PreviewContext.Provider value={{ values: preview, emit, setValue: setSourceValue, saveState: saveBlockState, setProperty: setCodeProperty, report: reportMask }}><FlowContext.Provider value={{ update: updateEdge, snapshot, layouts: connectionLayouts }}><BlockContext.Provider value={{ snapshot, enter, movePort, interact: () => { setAppearanceOpen(false); setUI(u => ({ ...u, inspector: false })); }, setHeader: (id, showHeader) => editCanvas(c => ({ ...c, nodes: c.nodes.map(n => n.id === id ? { ...n, data: { ...n.data, visuals: { ...n.data.visuals, showHeader } } } : n) })) }}><main className={`milver-workspace ${theme.rough ? 'rough-mode' : ''}`} aria-label="milver block diagram editor">
    <ReactFlow<BlockNode> style={{ background: canvasBackground(theme) }}
      nodes={nodes} edges={edges.map(e => ({ ...e, type: 'recipe', data: { route: e.type === 'default' ? 'bezier' : 'smoothstep', ...e.data } }))} nodeTypes={nodeTypes} edgeTypes={edgeTypes} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange}
      onConnect={connect} isValidConnection={validConnection} onDrop={onDrop}
      onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; }}
      onNodeDragStart={() => { snapshot(); setUI(u => ({ ...u, inspector: false })); }} onSelectionDragStart={() => { snapshot(); setUI(u => ({ ...u, inspector: false })); }}
      onNodeClick={event => { setActivePort(null); const interacting = event.target instanceof Element && !!event.target.closest('.block-editing'); setUI(u => ({ ...u, inspector: !interacting })); }} onNodeDoubleClick={(_, node) => enter(node.id)}
      onPaneClick={() => setActivePort(null)}
      onPointerDownCapture={event => { if(mode==='pan'){const viewport=canvasAt(documentRef.current,pathRef.current).viewport;panStart.current={x:viewport.x,y:viewport.y,pointer:event.pointerId};} }}
      viewport={canvas.viewport} onViewportChange={viewport => {
        const current = canvasAt(documentRef.current, pathRef.current).viewport;
        if (current.x !== viewport.x || current.y !== viewport.y || current.zoom !== viewport.zoom) editCanvas(c => ({ ...c, viewport }), false);
      }}
      minZoom={0.15} maxZoom={2.5} snapToGrid={ui.snap} snapGrid={[20, 20]}
      panOnDrag={mode === 'pan' ? true : [1, 2]} selectionOnDrag={mode === 'select'} nodesDraggable={mode === 'select'}
      connectionLineType={ConnectionLineType.SmoothStep} colorMode={theme.mode}
      defaultEdgeOptions={{ type: 'smoothstep' }}
      deleteKeyCode={null} fitView={initial.fit} fitViewOptions={{ padding: 0.35, maxZoom: 1 }} proOptions={{ hideAttribution: true }}
    >
      {theme.showGrid !== false && <Background bgColor="transparent" variant={BackgroundVariant.Dots} color="var(--grid-color)" gap={20} size={1}/>}
      {ui.minimap && <MiniMap className="diagram-minimap" nodeColor="var(--primary)" maskColor="var(--background)" maskStrokeColor="var(--border)" pannable zoomable ariaLabel="Diagram overview"/>}
    </ReactFlow>

    <Card className="floating-island identity-island"><IconButton label={ui.library ? 'Collapse block library' : 'Open block library'} aria-expanded={ui.library} aria-controls="block-library" onClick={openLibrary}><Menu/></IconButton><span className="wordmark">milver<span>.</span></span><ModeSelector mode={blockMode} onChange={next => { setBlockMode(next); setBlockSearch(''); setLibraryTab('blocks'); setUI(u => ({ ...u, library:true })); try { localStorage.setItem('milver.block-mode.v1',next.id); } catch { /* Optional preference. */ } }}/><Separator orientation="vertical"/><span className="project-title-field"><span className="project-title-measure" aria-hidden="true">{document.name || 'Untitled project'}</span><Input id="diagram-name" className="project-title-input" aria-label="Project title" title="Project title" placeholder="Untitled project" value={document.name} onFocus={snapshot} onChange={e => replace({ ...documentRef.current, name: e.target.value })}/></span></Card>

    <Card className={`floating-island tools-island ${projectRuntime.enabled?'has-execution':''}`} role="toolbar" aria-label="Canvas tools">
      <IconButton label="Select (V)" aria-pressed={mode === 'select'} variant={mode === 'select' ? 'secondary' : 'ghost'} onClick={() => setMode('select')}><MousePointer2/></IconButton>
      <IconButton label="Pan (H)" aria-pressed={mode === 'pan'} variant={mode === 'pan' ? 'secondary' : 'ghost'} onClick={() => setMode('pan')}><Hand/></IconButton><Separator orientation="vertical"/>
      <IconButton label="Undo" disabled={!history.past.length} onClick={undo}><Undo2/></IconButton><IconButton label="Redo" disabled={!history.future.length} onClick={redo}><Redo2/></IconButton><Separator orientation="vertical"/>
      <IconButton label="Clear canvas" disabled={!nodes.length && !edges.length} onClick={() => { editCanvas(c => ({ ...c, nodes: [], edges: [] })); setActivePort(null); notify('Canvas cleared · Undo to restore'); }}><Eraser/></IconButton>
      <IconButton label="Snap to grid and connected ports" aria-pressed={ui.snap} variant={ui.snap ? 'secondary' : 'ghost'} onClick={() => setUI(u => ({ ...u, snap: !u.snap }))}><Grid3X3/></IconButton>
      {projectRuntime.enabled && <><Separator className="execution-divider" orientation="vertical"/><div className="execution-controls" role="group" aria-label="Simulation controls"><IconButton label={projectRuntime.live ? 'Pause project' : 'Enable live project'} aria-pressed={projectRuntime.live} onClick={() => projectRuntime.setLive(!projectRuntime.live)}>{projectRuntime.live ? <Pause/> : <Play/>}</IconButton><IconButton label="Run project once" disabled={projectRuntime.busy} onClick={projectRuntime.step}><Play/></IconButton><IconButton label="Step project" disabled={projectRuntime.busy} onClick={projectRuntime.step}><StepForward/></IconButton><IconButton label="Stop project" onClick={projectRuntime.stop}><Square/></IconButton><IconButton label="Reset project instances" onClick={projectRuntime.reset}><RotateCcw/></IconButton><span role="status">{projectRuntime.busy ? 'Running…' : projectRuntime.error ? 'Error' : `${projectRuntime.live ? 'Live' : 'Paused'} · step ${projectRuntime.result?.tick ?? 0}`}</span></div></>}
    </Card>

    <Card className="floating-island actions-island" role="toolbar" aria-label="Diagram actions">
      <IconButton label="Browser MCP" onClick={()=>setMcpOpen(true)}><Bot/></IconButton>
      <IconButton label="Projects" onClick={() => setProjectsOpen(true)}><FolderOpen/></IconButton>
      <IconButton label="Import JSON" onClick={() => fileRef.current?.click()}><Upload/></IconButton><IconButton label="Export diagram" onClick={() => setExportOpen(true)}><Download/></IconButton><IconButton label="JSON editor" onClick={openJson}><Braces/></IconButton><Separator orientation="vertical"/>
      <IconButton label="Excalidraw mode" aria-pressed={theme.rough === true} variant={theme.rough ? 'secondary' : 'ghost'} onClick={() => updateTheme({ rough: !theme.rough })}><Pencil/></IconButton>
      <IconButton label="Appearance" aria-expanded={appearanceOpen} variant={appearanceOpen ? 'secondary' : 'ghost'} onClick={() => setAppearanceOpen(v => !v)}><Palette/></IconButton>
      <IconButton label={ui.inspector ? 'Collapse inspector' : 'Open inspector'} aria-expanded={ui.inspector} variant={ui.inspector && !appearanceOpen ? 'secondary' : 'ghost'} onClick={openInspector}><PanelRight/></IconButton>
    </Card>

    <Collapsible open={ui.library} className="left-panel-position" id="block-library"><CollapsibleContent><Card className="floating-panel library-panel" aria-label="Block library">
      <div className="panel-scroll" ref={libraryScrollRef}><div className="inspector-tabs library-tabs" role="tablist" aria-label="Library panel">{(['blocks', 'examples', 'my-blocks', 'libraries'] as const).map(t => <Button variant="ghost" size="sm" key={t} id={`library-tab-${t}`} role="tab" aria-controls={`library-panel-${t}`} aria-selected={libraryTab === t} onClick={() => setLibraryTab(t)}>{t === 'blocks' ? 'Blocks' : t === 'examples' ? 'Examples' : t === 'my-blocks' ? 'My Blocks' : 'Libraries'}{t === 'libraries' && <span className="tab-count">{document.modules?.length ?? 0}</span>}</Button>)}</div>
      <div role="tabpanel" id="library-panel-libraries" aria-labelledby="library-tab-libraries" hidden={libraryTab !== 'libraries'}><ProjectModules/></div>
      <div role="tabpanel" id="library-panel-my-blocks" aria-labelledby="library-tab-my-blocks" hidden={libraryTab !== 'my-blocks'}><MyBlocks/></div>
      <div role="tabpanel" id="library-panel-examples" aria-labelledby="library-tab-examples" hidden={libraryTab !== 'examples'}><ExamplesPanel mode={blockMode}/></div>
      <div role="tabpanel" id="library-panel-blocks" aria-labelledby="library-tab-blocks" hidden={libraryTab !== 'blocks'}>
        <div className="mode-library-heading"><strong>{blockMode.label}</strong><p>{blockMode.description}</p><Input aria-label="Search blocks" placeholder="Search blocks…" value={blockSearch} onChange={event=>setBlockSearch(event.target.value)}/><small>Select a block to inspect its code and logic.</small><Button variant="outline" size="sm" className="open-mode-examples" onClick={()=>setLibraryTab('examples')}>Open {blockMode.label === 'All blocks' ? 'worked' : blockMode.label} examples</Button></div>
        {paletteCategories.map(category => <Collapsible key={category.title} defaultOpen className="library-category"><CollapsibleTrigger asChild><Button variant="ghost" size="sm" className="category-toggle"><ChevronDown/><span>{category.title}</span></Button></CollapsibleTrigger><CollapsibleContent><div className="palette-grid">{category.items.map(t => <Button key={t.recipe || t.kind} variant="ghost" className="palette-tile" draggable onDragStart={e => { e.dataTransfer.setData('application/milver', t.kind); e.dataTransfer.setData('application/milver-recipe', t.recipe); e.dataTransfer.effectAllowed = 'copy'; }} onClick={() => addBlock(t.kind, undefined, t.recipe)} title={t.description} aria-description={t.explanation || undefined}><PaletteGlyph id={t.recipe || t.kind} data={{kind:t.kind,recipe:t.recipe}} input={t.inputs>0} output={t.outputs>0}/><span>{t.label}</span></Button>)}</div>{!category.items.length && <p className="category-empty">No blocks yet</p>}</CollapsibleContent></Collapsible>)}
        {!paletteCategories.length && <p className="no-results" role="status">No matching blocks. Try another search or mode.</p>}
      </div></div>
    </Card></CollapsibleContent></Collapsible>

    <ResizablePanel>{appearanceOpen ? <Appearance theme={theme} update={updateTheme} close={() => setAppearanceOpen(false)}/> : <Collapsible open={ui.inspector}><CollapsibleContent><Inspector maskError={selected ? maskErrors[selected.id] : undefined} node={selected} edge={selectedEdge} updateEdge={patch => selectedEdge && updateEdge(selectedEdge.id, patch)} nodes={nodes} activePort={activePort} setActivePort={setActivePort} update={updateBlock} resize={resize} updatePort={updatePort} removePort={removePort} addPort={addPort} enter={enter} duplicate={duplicate} remove={deleteSelection}/></CollapsibleContent></Collapsible>}</ResizablePanel>

    {(nested || document.nodes.some(node=>node.data.canvas)) && <Card className="floating-island breadcrumbs" aria-label="Canvas hierarchy"><IconButton label="Root canvas" onClick={() => goTo([])}><Home/></IconButton>{crumbs.map((crumb, index) => <span key={crumb.path.join('/')} className="breadcrumb-item"><ChevronRight/><Button variant="ghost" size="sm" aria-current={index === crumbs.length - 1 ? 'page' : undefined} onClick={() => goTo(crumb.path)}>{crumb.label}</Button></span>)}</Card>}

    <Card className="floating-island bottom-left-island"><IconButton label="Help and shortcuts" onClick={() => setHelpOpen(true)}><CircleHelp/></IconButton><Separator orientation="vertical"/><span className="diagram-stats">{nodes.length} blocks<span>·</span>{edges.length} connections</span><span className="release-version" title="Deployed release" aria-label="App version">v{__MILVER_VERSION__}</span><span className="save-label">{saved ? 'Saved locally' : 'Saving…'}</span></Card>
    <Card className="floating-island zoom-island"><IconButton label="Zoom out" onClick={() => void flow.zoomOut({ duration: 150 })}><Minus/></IconButton><span className="zoom-value">{Math.round(canvas.viewport.zoom * 100)}%</span><IconButton label="Zoom in" onClick={() => void flow.zoomIn({ duration: 150 })}><Plus/></IconButton><Separator orientation="vertical"/><IconButton label="Fit to view (1)" onClick={() => void flow.fitView({ padding: 0.35, maxZoom: 1, duration: 200 })}><Expand/></IconButton><IconButton label="Toggle minimap" aria-pressed={ui.minimap} onClick={() => setUI(u => ({ ...u, minimap: !u.minimap }))}><Map/></IconButton></Card>

    {projectRuntime.error && <div className="project-runtime-error" role="alert">{projectRuntime.error}</div>}
    {mcpOpen && <McpDialog close={()=>setMcpOpen(false)}/>}
    {projectsOpen && <ProjectsDialog diagram={document} close={() => setProjectsOpen(false)} openProject={next => { snapshot(); goTo([]); replace(next); notify('Project opened'); }}/>}
    <input className="sr-only" tabIndex={-1} ref={fileRef} type="file" accept=".json,application/json" aria-label="Import diagram file" onChange={async event => {
      const file = event.target.files?.[0]; event.target.value = '';
      if (file) { let text = ''; try { text = await file.text(); parseDiagram(text); importJson(text); } catch (error) { setJsonError(error instanceof Error ? error.message : 'Could not read JSON file'); setJson(text); setJsonOpen(true); } }
    }}/>

    <ExportDialog open={exportOpen} onOpenChange={setExportOpen} diagram={document} path={path} notify={notify}/>
    <Dialog open={jsonOpen} onOpenChange={setJsonOpen}><DialogContent className="json-dialog"><DialogHeader><DialogTitle className="dialog-title"><Braces/>JSON editor</DialogTitle><DialogDescription>Edit the complete project, including nested canvases, JavaScript libraries, block code, drafts, saved blocks, state and theme. Apply to rebuild the workspace.</DialogDescription></DialogHeader><Textarea className="json-source" aria-label="Diagram JSON" value={json} onChange={e => setJson(e.target.value)} spellCheck={false}/>{jsonError && <p className="json-error" role="alert">{jsonError}</p>}<DialogFooter className="json-footer"><Button variant="outline" onClick={() => void navigator.clipboard.writeText(json).then(() => notify('JSON copied'), () => notify('Clipboard unavailable. Select and copy the JSON.'))}><Copy/>Copy</Button><div><Button variant="outline" onClick={() => setJsonOpen(false)}>Cancel</Button><Button onClick={() => importJson(json)}><Check/>Apply to canvas</Button></div></DialogFooter></DialogContent></Dialog>
    <Dialog open={helpOpen} onOpenChange={setHelpOpen}><DialogContent><DialogHeader><DialogTitle>Working with milver</DialogTitle><DialogDescription>Build diagrams, connect signals, and organize systems into nested canvases.</DialogDescription></DialogHeader><div className="shortcuts">{[['Select / pan', 'V / H'], ['Pan temporarily', 'Space + drag'], ['Zoom', 'Scroll / pinch'], ['Fit to view', '1'], ['Undo / redo', '⌘ Ctrl + Z / Shift + Z'], ['Copy / paste blocks', '⌘ Ctrl + C / V'], ['Duplicate', '⌘ Ctrl + D'], ['Delete selection', 'Delete'], ['Export JSON', '⌘ Ctrl + S'], ['Leave parent canvas', 'Esc']].map(([action, key]) => <div key={action}><span>{action}</span><kbd>{key}</kbd></div>)}</div><Separator/><p className="help-note">Select a block to resize or drag it. Double-click a JavaScript block to use its controls; click outside it to finish. Double-click a Parent block to enter its canvas. Add Input and Output blocks inside to define its external ports. A collection of reusable block and canvas recipes. Connected constants, gains, sums and JS modules provide live value previews; feedback and time-domain simulation are left to consuming projects.</p><a className="license-link" href={`${import.meta.env.BASE_URL}THIRD_PARTY_NOTICES.txt`} target="_blank" rel="noreferrer">Third-party license notices<ArrowUpRight/></a></DialogContent></Dialog>
    {toast && <div className="editor-toast" role="status"><Check/>{toast}</div>}
  </main></BlockContext.Provider></FlowContext.Provider></PreviewContext.Provider></ProjectContext.Provider></RoughContext.Provider></TooltipProvider>;
}
export default function App() { return <ReactFlowProvider><Editor/></ReactFlowProvider>; }
