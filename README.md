# milver

A collection of reusable block, mask, connection, and nested-canvas recipes for future projects. The focus is on exploring and extending functionality.

A React + TypeScript block-diagram editor built with React Flow and actual [shadcn/ui](https://ui.shadcn.com/) components. The canvas fills the browser; controls and independently collapsible panels float above it.

## Run

Requires Node.js 22.12+ (Node 24 recommended).

```sh
npm install
npm run dev
```

Open the URL Vite prints. `npm run build` creates `dist/`, `npm run preview` serves the production build, and `npm test` runs the model tests.

## Release versions and social outputs

Every new main commit increases the generated patch version, displayed in the editor and published at `/version.json`. Full Git history is used in CI; builds never create version-bump commits. After successful tests/builds, the release-output job generates platform-specific English X, Reddit and LinkedIn drafts, editorial images, real Chromium screen recordings (GIF/MP4), screenshots and editable example JSON. Recordings verify live ES-module outputs before being saved; release metadata stays outside the social copy. Multi-commit pushes receive a bundle for each first-parent commit. The most recent release also includes a general current-state media set. These drafts are not automatically posted to social networks.

Run `npm run outputs` for a release bundle, or `npm run outputs:current` for the general collection. Browse `outputs/releases/v<version>/index.html` or `outputs/current-state/index.html`. FFmpeg and Chromium (`npx playwright install chromium`) are required for screen recording; `--stills-only` creates an image-only preview. Read [outputs/README.md](outputs/README.md) for formats and provenance. CI publishes persistent ZIP downloads under [GitHub Releases](https://github.com/davidgcorr/milver/releases), with a 90-day Actions artifact as a second copy. Generated binaries are kept out of Git history.

## Continuous deployment

Production is served at **https://milver.davidgc.com/** with Cloudflare DNS/CDN in front of GitHub Pages. The repository's Pages custom domain is `milver.davidgc.com`, and the `PAGES_BASE_PATH` Actions variable is `/`. Pushes to `main` still run tests, build, check assets and deploy automatically. The Cloudflare CNAME for `milver` points to `davidgcorr.github.io`; keep that record aligned with the Pages origin. This setup does not need a Cloudflare API token in GitHub Actions.

[`.github/workflows/pages.yml`](.github/workflows/pages.yml) validates pull requests and deploys pushes to `main` to GitHub Pages and, when configured, Cloudflare Pages. Tests run before separate builds for the two hosting paths. Each deployment has its own job, so one platform's deployment failure does not stop the other. Pull requests and manual runs from other branches never deploy.

### GitHub Pages

[`.github/workflows/pages.yml`](.github/workflows/pages.yml) runs tests and builds the app on pull requests and pushes to `main`. After a successful build on `main`, it deploys `dist/` to GitHub Pages. You can also run it manually from the Actions tab with `main` selected. Pull requests only run validation.

In the repository's **Settings → Pages → Build and deployment**, select **GitHub Actions** as the source ([Vite deployment guide](https://vite.dev/guide/static-deploy#github-pages)). Once this workflow is pushed to `main` and succeeds, the app will be available at <https://davidgcorr.github.io/reactflow-recipes/>. The workflow uses the built-in GitHub token; no personal access token or deployment secret is needed.

The deployment build sets Vite's base URL to the repository path (override the `PAGES_BASE_PATH` repository variable with `/` for a custom domain), so scripts, styles, and public links work under `/reactflow-recipes/`. Local development keeps its default root path. To check the Pages build locally:

```sh
npm run build -- --base /reactflow-recipes/
node scripts/check-deploy-build.mjs /reactflow-recipes/
npm run preview
```

Open `http://localhost:4173/reactflow-recipes/`.

### Cloudflare Pages

Create a **Direct Upload** Pages project in Cloudflare with production branch `main` (for example, `reactflow-recipes`). Follow [Cloudflare's CI deployment guide](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/) to create an API token with **Account → Cloudflare Pages → Edit**, scoped to the deployment account.

In the GitHub repository's **Settings → Secrets and variables → Actions**, add:

| Type | Name | Value |
| --- | --- | --- |
| Secret | `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account ID |
| Secret | `CLOUDFLARE_API_TOKEN` | Pages API token |
| Variable | `CLOUDFLARE_PAGES_PROJECT_NAME` | Existing Pages project name, e.g. `reactflow-recipes` |

The Cloudflare deployment job stays disabled until the project-name variable is set. Once configured, a successful push to `main` or a manual workflow run on `main` uploads the root-path build to Cloudflare Pages. The deployment URL appears in the GitHub `cloudflare-pages` environment. Credentials are only supplied to the production deployment job. GitHub Pages continues to work without Cloudflare credentials.

This workflow uploads prebuilt static assets; it does not create the Cloudflare project or configure a custom domain. Use Direct Upload so Cloudflare does not perform a second Git-triggered build. To check its build locally:

```sh
npm run build -- --base /
node scripts/check-deploy-build.mjs /
```

The workflow checks HTML asset paths plus the public runtime, favicon and license file for both hosting paths before publishing. Local projects are stored per browser origin, so GitHub Pages and Cloudflare have separate local storage; export/import project JSON to move projects between them.

## Workspace

- The project title can be edited beside the milver wordmark at the top left.
- The top-left button opens/closes the floating block library. The **Blocks** tab starts with Sources, followed by Operators & functions, JavaScript, Sinks and Structure. Tiles preview input and output ports. **My Blocks** has collapsible Block Examples, Saved Blocks and My Projects sections. The **Libraries** tab manages project-wide JavaScript packages without creating canvas blocks. Selecting a block or wire opens the inspector; deselecting minimizes it. The top-right panel button also opens/closes it. **Clear canvas** removes blocks and wires from the active canvas and supports Undo. The **Projects** folder button stores named snapshots in this browser, with Open, Update, Rename, Delete and JSON download. Import JSON into the project manager to add projects without replacing the current canvas. Drag the left edge of the right panel to resize it; the width is saved locally. Keyboard users can focus its separator and use the arrow keys.
- Canvas tools float at the bottom; the canvas hierarchy shows a home icon at the top and parent block names inside nested canvases. Import, export, and JSON editor use icon buttons with accessible labels and tooltips.
- Drag a block from the library to place it. Clicking a library item adds a block near the viewport center. Double-click a JavaScript block to use its controls; click outside it to return to dragging.
- Drag blocks to move them; moving a block hides the inspector. Select a block to reveal four corner resize handles. The inspector has **Properties** (names, values, descriptions, ports), **Render** (appearance and the render function), **Code** (logic, port mappings and runtime feedback), and **JSON** (editable block data) tabs.
- Block labels sit outside the bottom border. A subtle, divided type breadcrumb (for example, `Sources › String`) can be collapsed with its chevron and restored using the chevron on hover or **Render → Type breadcrumb**.
- Inputs and outputs can sit on the left, right, top, or bottom. Multiple ports on a side are evenly spaced. Hover over a port for one second, then drag the small grip beside it to move it along any border; drag the circular port itself to connect wires. Focus a grip and use arrow keys for fine adjustment. Ports magnetize to the center and evenly spaced positions on their destination border. Port names appear only while hovering over that port. Custom positions, including parent interfaces, are saved in JSON and used in exports. Move a port and its connections follow it.
- Ports use concentric circles: outputs have a filled core, inputs have hollow blue rings. Drag an output to an input to connect them. Outputs can fan out; each input accepts one connection. Connections between different blocks can form feedback loops.
- Scroll or pinch to zoom. Hold Space and drag, use the middle/right mouse button, or choose the hand tool to pan. Drag the background in selection mode to select multiple blocks.
- Edits are saved locally in your browser. Export a JSON file for a portable copy. The importer reads the previous recipe's version-1 diagrams; previous local data is migrated without deleting the old storage entry.

## Parent blocks and nested canvases

1. Add a **Parent block** from the library. It starts with an internal Input → Gain → Output example.
2. **Double-click** it to enter its own canvas. The inspector's Enter canvas button and the block's arrow also enter it.
3. Add **Input** and **Output** interface blocks from the library inside the parent. These entries appear only inside nested canvases.
4. Rename an interface block to name the parent's external port. Choose **Side on parent** to position that port on the left, right, top, or bottom.
5. Connect an Input block's output to the internal system; connect the internal system to an Output block's input.
6. Return using the breadcrumb, back arrow, or Escape. The parent exposes exactly the interfaces defined inside it.

Input and Output markers inside a parent are compact 28 × 28 ports, with a small handle and an external name. Larger legacy interface blocks migrate to the compact size without changing port IDs or wiring. Inputs and outputs remain synchronized in both directions: editing a parent's port name/side updates its internal interface block. Adding a parent's port creates the corresponding interface block inside. Deleting either removes its internal and external incident connections. Parents can contain further parents, up to 16 levels. Each canvas keeps an independent viewport. Undo/redo includes nested edits and restores the relevant canvas.

`examples/parent-block.json` contains a complete connected nested controller you can import. `examples/two-blocks.json` is a minimal flat example.

## shadcn theme

The first workspace uses a black-and-white Neutral palette. Open the palette icon to change Light/Dark mode, choose a preset, tune **OKLCH hue and chroma**, or change corner radius. Chroma 0 is monochrome. Canvas customization also includes a saved **Rough mode** switch and **Roughness** slider (0–3) for hand-drawn block outlines and arrows (including publication exports), a grid switch and Plain, Aurora, Ocean and Sunset backgrounds. `theme.rough`, `theme.roughness`, `theme.showGrid` and `theme.canvasBackground` are saved in diagram JSON alongside the theme. Blocks, ports, floating panels, dialogs, and controls share the same semantic CSS variables. Legacy per-block `data.color` remains in JSON for compatibility. `data.visuals` optionally overrides theme fill and ink and controls header, label, mask content, port labels, dimensions and radius. Use **Use theme colors** to clear fill and ink overrides.

The official shadcn CLI generated the components in `src/components/ui/`. Radix provides keyboard interactions, focus management, dialogs, collapsibles, selects, tooltips, and sliders. `components.json` configures future shadcn additions. `src/theme.ts` maps theme settings to semantic tokens.

Block shapes are configured in **Render → Appearance → Block shape**. Choose Rectangle, Circle, Ellipse, Rhombus / diamond, Rhomboid, Polygon (3–16 sides with rotation), or Custom Bézier. Circle fits the smaller dimension; equal width and height fill the bounds. For a custom curve, drag anchors and tangent handles in the preview, or focus a handle and use arrow keys (Shift for finer adjustments). **Add point** splits the segment after the selected anchor without changing the curve; **Remove point** keeps at least three anchors. **Reset curve** restores the default ellipse. Shapes scale when resizing blocks, and ports follow the outline. Interface ports keep their compact circle.

Shape type, polygon settings, Bézier anchors and tangent handles are stored in `data.visuals.shape`. The complete shape is preserved by JSON import/export, nested canvases, saved blocks and project snapshots. SVG, PNG, GIF and live HTML exports use the same outline, port positions and content clipping, including rough mode.

## JSON ↔ UI

`src/model.ts` defines the versioned schema, templates, validation, serialization, and immutable canvas updates. A diagram contains `version: 1`, `name`, `nodes`, `edges`, `viewport`, and optional `theme` and `modules`.

Each block has `id`, `type: "block"`, `position`, `width`, `height`, and `data` with its label, kind, description, display value, legacy color, and ports. A port has `id`, `name`, `type: "input" | "output"`, and `side: "left" | "right" | "top" | "bottom"`. Edges refer to node IDs and port IDs through `source`, `sourceHandle`, `target`, and `targetHandle`.

Parent blocks use `data.kind: "subsystem"` and `data.canvas: { nodes, edges, viewport }`. Their external ports correspond to `inport` and `outport` nodes in the child canvas:

- The parent's port ID equals its interface block's node ID.
- Its port name equals the interface block's `data.label`.
- Its side comes from the interface block's `data.exposedSide`.
- An `inport` exposes a parent input but has one output inside the canvas.
- An `outport` exposes a parent output but has one input inside the canvas.

Import validates all nested canvases, interface consistency, connections, dimensions, IDs, viewport values, and theme settings before replacing anything. Limits are 2,000 total blocks, 10,000 total connections, and 16 nested levels. Invalid imports leave the existing diagram untouched. Selection and measured DOM sizes are excluded from JSON at every nesting level. JavaScript computations retain their imports, exports, comments and whitespace. Code, Render and library editor drafts are saved separately from active source, included in JSON, and restored without running; use the corresponding Apply button to activate them. Custom interface-block dimensions are also preserved.

Every JSON download path (export dialog, keyboard shortcut and Projects) captures URL libraries plus static imports, re-exports and literal dynamic imports. The JSON editor prepares the same complete document. Sources must be browser-compatible ES modules with CORS access during the first export. Failed downloads, computed dynamic imports and temporary blob module URLs stop the backup with a clear error instead of producing a partial file. Snapshots support up to 256 remote module files, 2 MB per source, and 40 MB of original/resolved source text; an imported snapshot can be re-exported offline. Unapplied drafts are backed up as text and are not fetched or executed.

Theme example:

```json
{ "mode": "light", "hue": 0, "chroma": 0, "radius": 10 }
```

`canvasAt`, `updateCanvas`, `makeNode`, `serializeDiagram`, and `parseDiagram` are reusable independently from the editor.

## Publishing exports

Use the download icon at the top right to open the export dialog. JSON remains available there, and Cmd/Ctrl+S still exports the editable JSON source.

| Format | Publishing use |
| --- | --- |
| Screenshot | PNG captured from the actual running browser tab, including JavaScript/JSX, iframe content, graphs and live values. |
| Video | Real tab recording of interactions and running blocks. MP4 when the browser supports H.264 recording, otherwise WebM. |
| GIF | A looping capture of the actual running tab, up to 10 seconds and 800 px wide, with 256 colors. |
| SVG diagram | Vector shapes, connections and labels. Dynamic block content is represented by its recipe/module name; use Screenshot for the rendered appearance. |
| HTML | Standalone viewer with live JavaScript/JSX visuals, connected inputs and interactive source controls. |
| JSON | Complete project backup: all canvases, code, libraries and remote JavaScript dependencies, drafts, saved blocks, data, state, wiring, metadata and theme. |

Screenshot, Video and GIF use the browser’s native tab capture rather than recreating the DOM. Click **Capture screenshot** or **Start recording**, then choose **this tab** in the sharing picker. The dialog, panels, toolbars, minimap and editing handles hide automatically. Capture includes the current view: pan and zoom before starting. During a recording you can interact with the blocks; capture ends after the selected duration, stopping sharing finishes early, and Escape cancels. Sharing tracks always stop when export ends or is cancelled. Capture needs a desktop browser with screen-sharing support. No capture is uploaded.

SVG and HTML can export the current canvas or the entire nested system. SVG arranges canvases as sheets; HTML makes parent canvases navigable and defaults to Entire system. SVG supports transparent backgrounds and a title. JSON always includes the complete project.

After a download, **Copy embed** provides an `<img>` tag for images, a `<video>` tag for recordings, or an `<iframe>` tag for HTML. Upload the file to your own website and replace `src` with its published path. For example:

```html
<img src="/diagrams/system.svg" alt="System diagram" style="max-width:100%;height:auto" loading="lazy">
<iframe src="/diagrams/system.html" title="System diagram" width="100%" height="600" style="border:0" loading="lazy"></iframe>
```

The HTML viewer opens parent blocks by double-clicking or by focusing them and pressing Enter/Space. Breadcrumbs and Escape return to the parent. Each level retains its pan and zoom during viewing. It packages React/UI, built-in math, graphics, styles, scripts, and license notices into one file; no account or server application is needed. Project libraries imported by URL and remote iframe pages still need network access. Websites that strip scripts can use SVG, PNG, or GIF instead.

Exporting downloads files locally; it does not publish or upload anything. Native tab capture lives in `src/export/capture.ts`, structural rendering in `src/export/scene.ts`, HTML viewing in `src/export/html.ts`, browser encoding in `src/export/download.ts`, and the shadcn dialog in `src/components/export-dialog.tsx`.

## Shortcuts

| Action | Shortcut |
| --- | --- |
| Select / pan tool | V / H |
| Temporarily pan | Space + drag |
| Fit canvas | 1 |
| Undo / redo | Cmd/Ctrl+Z / Cmd/Ctrl+Shift+Z |
| Duplicate selection | Cmd/Ctrl+D |
| Delete selection | Delete / Backspace |
| Export JSON | Cmd/Ctrl+S |
| Leave parent canvas | Escape |

Shortcuts do not run while typing in fields or using a dialog, select, or slider.

## Attribution

React Flow is MIT licensed. The application hides its on-canvas badge using `proOptions.hideAttribution` and retains the copyright and permission notice in `THIRD_PARTY_NOTICES.txt` and the production asset `THIRD_PARTY_NOTICES.txt`, linked from Help. The maintainers request supporting the project through React Flow Pro when removing the badge; see their [attribution guidance](https://reactflow.dev/remove-attribution).

The editor uses the official `@xyflow/react` package from [xyflow/xyflow](https://github.com/xyflow/xyflow). A reference checkout was fetched to `/tmp/reactflow-recipes-xyflow-reference` during initial development.

This is a diagram editor, not a numerical simulation engine. Constants, gains, sums, and JavaScript recipes provide live value previews. Integrators and other simulation placeholders do not simulate a numerical system.

## Project libraries

Open **Libraries** in the left panel to add an ES module URL, upload `.js`/`.mjs` files, or create an embedded module. Expand an imported library to edit its alias, URL or source; use its trash button to remove it. These edits support undo/redo. Importing a library never creates a block or any connections.

Libraries are exposed to every mounted JavaScript block, including its render function, as `modules.alias`. For example, a library saved as `helper` with `export const double = x => x * 2` is available as `modules.helper.double(x)`. Embedded libraries can import each other by project alias. The block’s code can also use dynamic imports for project aliases. Remote libraries must be browser-compatible ESM with CORS support. Embedded React libraries can import `react`, `react-dom`, `react-dom/client` and `react/jsx-runtime`; those specifiers resolve to the bundled UI instance so hooks remain compatible. Remote React component libraries should externalize those React imports. Uploaded source is embedded in JSON. JSON downloads also capture URL library sources and their transitive JavaScript imports into `moduleSources`, preserving original URLs and source text. Imported snapshots use these embedded sources in both block renderers and shared computations, so captured JavaScript does not need another download. Runtime HTTP requests, iframe content and external assets such as images or separately fetched Wasm files still require their original resources.

## JavaScript logic and rendering

**JavaScript → Module** provides two complete, editable functions. Code computes and emits data; Render is a synchronous React function component returning JSX. The editor supplies their lifecycle and shared scope.

```jsx
async function run({ inputs, state, emit }) {
  state.result = Number(inputs.input1 ?? 0) * 2;
  emit(state.result);
}

function render({ inputs, state, block, modules }) {
  const color = inputs.input2 ?? '#0ea5e9';
  return <div style={{ padding: 16, color }}>
    <small>{block.label}</small>
    <strong style={{ display: 'block', fontSize: 32 }}>{state.result}</strong>
  </div>;
}
```

Code runs before the component renders. Input, parameter and block-property updates rerun Code and refresh Render. Saved state mutations also repaint the component without rerunning Code or restarting its timers. Calling `await render()` explicitly remains supported. Render must return JSX synchronously; use effects for asynchronous visual work.

The same scope is available as function arguments or directly inside both functions:

| Name | Purpose |
| --- | --- |
| `inputs`, `variables` | Port IDs and configured input aliases |
| `state`, `setState(patchOrUpdater)` | Shared saved JSON state; direct nested mutations also repaint |
| `block` | Live id, label, description, kind, parameter value, dimensions, position, ports, visual settings and other block metadata; `block.state` refers to saved state |
| `modules.alias` | All imported project/block libraries; bundled React and controls are also available as `modules.React` and `modules.shadcn` |
| `value`, `renderer`, `ports`, `wasm` | Parameter string, viewer settings, port definitions and Wasm configuration |
| `actions` | Event behavior defined in Code and called from JSX; functions are kept outside saved JSON |
| `emit(value, port)`, `emitEvent(value, port)` | Publish outputs or distinct events; defaults to the first output |
| `setValue(string)`, `setProperty(path, value)` | Save the parameter or control a block property |
| `onCleanup(fn)` | Dispose resources owned by Code before its next run or unmount |

`React`, `useState`, `useEffect`, `useLayoutEffect`, `useRef`, `useMemo` and `useCallback` are in scope. `useState` keeps transient component UI state across input updates. Use saved `state` or `setState()` for values that must travel in JSON. React effects run normally and clean up on dependency changes/unmount. Components keep their identity while inputs or block properties change. Visual errors stay inside the block and a later valid input can recover the component.

The bundled components are `Button`, `Slider`, `Select`, `SelectTrigger`, `SelectValue`, `SelectContent`, `SelectItem`, `<MathValue value={state.result} fontSize={24}/>` and `<Latex tex="x^2" fontSize={24}/>`. Math components retain the fitted KaTeX/MathML presentation and clean up their observers. Numeric render functions expose font size and precision as simple constants. Three.js uses a ref and an effect whose cleanup releases its graphics resources.

For behavior controlled by inputs, keep output logic in Code and connect it to JSX through actions:

```jsx
async function run({ inputs, state, actions, emit }) {
  state.enabled = Boolean(inputs.input1 ?? true);
  state.count ??= 0;
  actions.increment = () => { state.count++; emit(state.count); };
}

function render({ state, actions }) {
  return <Button disabled={!state.enabled} onClick={actions.increment}>
    Increment · {state.count}
  </Button>;
}
```

Use `setProperty('label', 'Result')`, `setProperty('width', 280)` or `setProperty('visuals.background', '#ffffff')` in Code, or in a React effect, to control the block itself. Supported inspector fields are validated and recorded in `data.controlledProperties`; corresponding controls and resize handles lock automatically. Remove the code assignment and release ownership in Render to resume UI editing.

CodeMirror highlights JavaScript/JSX and JSON. **Use React template** stages the current block’s JSX template without overwriting its saved renderer until Apply. **Block help & snippets** offers complete component examples in Render and insertable code snippets in Code. `data.module`, `data.render`, `data.state`, libraries, geometry, controls and wiring all travel in project JSON. State and output values must be bounded JSON data; infinity is supported, while functions, cycles and NaN are rejected.

**Data types** includes Number, Boolean, String, Vector, Matrix and Tensor. **Controls** includes Slider, Selector and Button. **Data sources** includes Text and CSV. Counter and Trigger are in Block Examples. Their logic and render bodies use the same API. `setValue(string)` saves a source parameter; source controls use it for slider positions, selector choices and button counts. Counter periods are milliseconds (minimum 16 ms). Trigger counts rising input edges.

**My Blocks → Block examples** contains Three.js and LaTeX examples with graphics in Render. Three.js registers its required package in Libraries; LaTeX uses the bundled renderer. The Three.js example needs WebGL. **WebAssembly** starts with a working two-input integer add binary. Import another `.wasm` file in Code and choose the exported function. The binary, wrapper logic and rendering all round-trip through JSON.

JavaScript blocks run in opaque-origin iframes with `sandbox="allow-scripts"`. They cannot access the editor DOM or its local storage. Library namespaces are shared within a block’s logic and rendering, while each iframe has its own library instances. Pure visible JavaScript graphs run in their block frames; the shared project worker is used for nested routing and explicit shared computations. Custom JavaScript runs while its canvas is mounted; hiding mask content leaves the runtime mounted. HTML publications run saved Code/Render functions in sandboxed frames; live screenshots and recordings include the actual rendered content; SVG diagram exports show static labels. JSON preserves executable code and configuration.

**Math viewer** handles numeric presentation, and **General viewer** shows formatted JSON and JavaScript values. It now uses the same editable `run()` and `render()` functions as other math blocks. Tune the LaTeX, font size, precision, slice selection, colors or JSX layout in Render; the source and saved state travel in JSON. Older viewer nodes receive the default functions when loaded. It accepts scalars, vectors, nested matrices/tensors, older shaped tensors, and runtime preview metadata. It uses LaTeX for numeric data and text for other values. Choose precision, formula font size and tensor slice in Properties. Scope and Python are no longer offered in the palette; older saved projects remain readable.

## Reusable blocks, operators and sinks

Use **Save to My Blocks** in a JavaScript block’s inspector to capture its name, dimensions, parameter, ports, saved state, logic, rendering and project libraries. Insert a saved block to create an independent instance with a fresh ID. Deleting a saved definition leaves placed instances intact. Definitions live in `diagram.myBlocks` and travel with JSON and project undo/redo. Aliases with conflicting library definitions are reported before insertion.

**Operators & functions** includes Gain (scalar or tensor scaling), matrix multiplication, addition/residuals, elementwise multiplication/scaling, dot/cross products, transpose, reshape, tensor contraction, softmax, GELU, layer normalization, linear projection and scaled dot-product attention. Adding a numeric source or operator registers the bundled TensorFlow.js runtime if needed. Its code calls `modules.tensorMath`, a stable facade around TensorFlow.js tensor operations; `modules.tf` exposes the low-level API. Custom project libraries keep their aliases. Unconnected ports use the example defaults in Parameter. The CPU backend is bundled for offline execution in sandboxed frames and workers. It uses float32 computation and disposes temporary tensors after each operation. The facade supports broadcasting, batched/vector matrix products, stable softmax, normalization and optional causal attention.

Open **My Blocks → My Projects** for **Attention · text to output** ([JSON](examples/attention-step-by-step.json)) or **Transformer forward pass** ([JSON](examples/transformer-forward.json)). Both start with text → word tokenization → dictionary IDs → embedding lookup, then expose Q Kᵀ → scale by 1/√dₖ → row-wise softmax → multiply by V → multiply by W₀. The full example also includes token embeddings, explicit Q/K/V weight matrices, residuals, layer normalization and a two-layer feed-forward network with GELU. Weights are editable Matrix sources; biases are in the Linear block parameters. These are small, untrained, single-head examples. A third **Tokenizing “dictionary”** example ([JSON](examples/tokenization-dictionary.json)) demonstrates greedy longest-match pieces `dict · ion · ary`, integer IDs and embedding lookup. Vocabularies and embedding tables are editable in Parameter. These tokenizers are small educational examples, not pretrained tokenizers or a BPE training implementation. `node scripts/create-transformer-example.mjs` regenerates all three from the stock blocks.

**Sinks** includes a Math viewer and a separate General viewer for JavaScript objects, arrays and scalar values, plus a line graph and a scatter plot. The line graph accepts a numeric vector or retains the last 128 scalar values. The scatter plot accepts `[[x,y], ...]` pairs and displays up to 256 points. Graph state and editable SVG/JSX rendering round-trip through JSON.

Numeric sources use Python-style list notation: `[1,2,3]`, `[[1,2],[4,5]]`, or `[[[1,2]],[[3,4]]]`. A small parser accepts these lists (including trailing commas and `inf`, `-inf`, `Infinity` or `∞` tokens), checks rectangular shape and numeric values, and converts them to temporary TensorFlow.js tensors. Ports and saved state carry plain nested arrays, so every source, operator and viewer uses the same transferable format. Earlier `{shape, data}` inputs are still understood. In a numeric block’s Render function, change `const fontSize = 24` to tune formula size.

Canvas Ctrl/Cmd+C copies all selected blocks and their internal connections; Ctrl/Cmd+V pastes independent copies with new IDs, preserving nested parent interfaces and library definitions. Browser clipboard access has an in-app fallback. Text/code editors keep their usual clipboard behavior.

The Libraries panel includes reference cards for React, shadcn/ui, KaTeX and TensorFlow.js. Project JSON records the numeric runtime as `{ "builtin": "tensorflow", "referenceUrl": "https://www.tensorflow.org/js" }`; it does not embed the large compiled dependency. Importing JSON restores the same bundled CPU implementation.

TensorFlow.js was chosen for editable model construction and tensor operations ([tensor/operation guide](https://www.tensorflow.org/js/guide/tensors_operations)). ONNX Runtime Web is a strong alternative for executing existing ONNX models ([documentation](https://onnxruntime.ai/docs/get-started/with-javascript/web.html)); Transformers.js targets pretrained model pipelines. This editor needs individual operations that users can wire into a forward model.

## Existing project compatibility

Saved version-1 diagrams load into the common full-function format: Code contains `run(...)`, Render contains `render(...)`, and state is stored in `data.state`. Untouched legacy recipes upgrade to the current JSX templates. Custom legacy mount code is preserved in Render, with Code owning its output actions, so DOM drawing no longer lives in Code. Existing asynchronous/imperative Render functions remain supported. The bundled block examples and all project JSON files use the full-function format. Run `node scripts/normalize-examples.mjs` to normalize manually maintained examples; the example generators also produce this format.

Older Import module, function, constructor, method, property and JS computation nodes remain supported when loaded from JSON; they are no longer generated from library imports. [`examples/shared-modules.json`](examples/shared-modules.json) demonstrates this earlier shared worker API, including live class instances, nested interface routing, and Run/Step execution. Its computation code uses the same full `run({ inputs, modules, state, parameters, tick })` function. The worker export adapter is internal. That worker state and live instances are transient; the new JavaScript block state is saved explicitly in `data.state`.

`npm run dev` and `npm run build` generate the isolated worker bundle from `src/project/worker.ts`. Restart the dev command after editing worker source.

## Connection recipes

Connections have distinct default colors, clear input arrowheads, and repeated direction chevrons along longer paths. Automatic orthogonal routes look for separate lanes around blocks and overlapping wires; a background halo distinguishes crossings. Hover or select a connection to emphasize its path and endpoints; its tooltip names both blocks and ports. Custom colors and manually edited routes take precedence. The same paths, colors, and direction cues appear in publication exports.

Select a connection to choose **Orthogonal** or **Bézier curve**, stroke color and width, and **None**, **Moving dashes**, **Travelling pulse**, or **Travelling glow** animation. Travel time and reverse flow are configurable per connection. Drag any wire directly without selecting it first; there are no separate movement handles. Horizontal sections move up/down and vertical sections move left/right. Curves can be dragged anywhere to create or move a shaping point. Double-click a curve to insert a point, or double-click near an existing point to remove it. Focus the wire and use arrow keys to nudge the section under the pointer (Shift moves one pixel). Escape cancels an active drag. **Reset route** restores automatic routing. The **Arrow mask** selector offers **Plain**, **Pipe**, **Rough**, **Spiral**, and **Dashed** styles, independently of routing and animation. Masks persist with the diagram and appear in exports. Orthogonal routing retains square-axis segments with rounded corners; Bézier routing passes smoothly through the waypoints.

`src/connection-layout.ts` and `src/connections.ts` share route geometry between the editor and publication exports. Exported SVG/PNG/HTML/GIF use the chosen routing and basic block appearance. HTML publications render programmable masks using their saved Code/Render functions in sandboxed frames. SVG/PNG/GIF keep static representations; JSON retains editable executable source. The publication GIF's existing global flow animation remains independent of editor animation settings.

Infinity example: `[[2,-inf,0],[0,2,0],[0,0,1]]`. Infinity remains numeric through TensorFlow operations, sandbox messages, saved state, clipboard and JSON import/export, and renders as ∞. Because JSON has no infinity literal, saved values use the reserved tagged form `{ "$number": "-Infinity" }` or `{ "$number": "Infinity" }`. Undefined arithmetic that produces NaN is reported as an error rather than being saved as null.

Connection animation supports moving dashes, travelling pulses and travelling glow. **Animated element size** sets the pulse/glow diameter or dash thickness in pixels. These settings, travel time and direction persist in connection JSON; GIF export retains element size and glow. The grid is transparent over every canvas background.

Block icons and category trails share one definition across the library, inspector and canvas header. JavaScript examples append their example name, such as `JavaScript > Module > Word tokenizer`. Trails are derived from the saved block kind and recipe. Code, Render and JSON editors use explicit syntax colors in light and dark themes.

**Data sources → Text** preserves multiline text and whitespace, with `.txt` import in Properties (up to 10,000 characters). **Data sources → CSV** imports or edits CSV, supports quoted/multiline cells and escaped quotes, selectable delimiters, headers, and optional conversion of finite numeric cells. Without headers it emits rows that connect to matrix operators; with headers it emits records. CSV previews accept up to 500 rows, 32 columns and 10,000 cells. Both sources retain their content, editable run/render functions and settings in project JSON.

**My Blocks → My Projects → NanoGPT · character forward pass** ([JSON](examples/nanogpt-characters.json)) groups the logic into Tokenization, Embeddings, GPT Block and LM Head parents. The GPT Block contains nested Causal Attention and MLP parents. Double-click to inspect their code and wiring. Internal computations execute in the project runtime while their parents are closed. The example follows NanoGPT's [character vocabulary preparation](https://github.com/karpathy/nanoGPT/blob/master/data/shakespeare_char/prepare.py) and [forward model structure](https://github.com/karpathy/nanoGPT/blob/master/model.py): sorted character IDs → token plus learned position embeddings → pre-norm causal attention and MLP residuals → final normalization → tied embedding weights → next-character probabilities and greedy decoding. It is a deterministic, untrained teaching model with one head, one layer, four embedding channels and a 16-character context; it does not load trained NanoGPT weights. The vocabulary comes from `hello world\n`; edit the vocabulary computation's corpus and match the CSV embedding rows to its sorted vocabulary to support more characters. The CSV token table is shared by the embeddings and language-model head. Run `node scripts/create-nanogpt-example.mjs` to regenerate it.

With **Snap to grid and connected ports** enabled, dragging a block or selection also aligns opposite connected ports within 12 screen pixels. This accounts for port offsets and block dimensions. Drag any part of an orthogonal wire, including the first and last sections: horizontal segments move up/down and vertical segments move left/right. Endpoint attachments stay fixed, with doglegs added when moving an end segment. The wire itself accepts arrow keys (Shift for one-pixel adjustments); each drag is one undo step. Clicks leave the route and undo history unchanged. Manual routes persist as `edges[].data.routePoints` and use the same path in exports; **Reset route** restores automatic routing.

**Block Examples** now includes **Counter** (formerly Clock) and **Trigger**. Old Clock recipes remain loadable. **Sinks → General viewer** shows formatted JSON and a value type, with editable rendering; **Math viewer** keeps its existing mathematical rendering.

**My Blocks** uses the same section spacing and block tiles as the Blocks tab. Saved tiles can be clicked or dragged onto the canvas; their delete button appears on hover or focus. **My Projects** contains local saved projects and included examples, each identified by a JSON file icon, project type, author, date and block count. Author and document dates are optional `metadata.author`, `metadata.createdAt` and `metadata.updatedAt` fields in project JSON. Missing authors are shown as “Author not set”; saved-project cards use the local snapshot date. Local cards refresh when projects are saved, renamed, imported or deleted in the project manager.

**My Blocks → Block Examples** includes Metric card (input-controlled number and color), Progress ring (value and maximum), Input-gated button (enabled state and payload), Input-driven block (code-controlled title, background and width), Input-driven pulse (enable/period), Toggle, and Library-powered badge (shared imported formatting/color functions). Open **My Blocks → My Projects → Interactive blocks · React + inputs** for a wired playground ([JSON](examples/interactive-blocks.json)); double-click source controls and buttons to interact. Change the slider, color selector, enable toggle and period to see visuals, outputs and locked properties update. `node scripts/create-interactive-example.mjs` regenerates the project.

## Iframe blocks and appearance controls

**JavaScript → Iframe** embeds editable page HTML or an HTTP(S) URL. In Properties, select HTML/URL and edit the page. Its React render function uses `<Iframe data={state.payload} onMessage={actions.receive}/>`; the helper detaches observed state, sends the newest inputs after load/ready and on updates, and does not reload the page when inputs change.

An embedded page can receive and reply to values with this protocol:

```js
addEventListener('message', event => {
  if (event.source !== parent || event.data?.type !== 'milver-input') return;
  const { input1, input2 } = event.data.inputs;
  // Update the page, then return JSON-compatible data to the block's output.
  parent.postMessage({ type: 'milver-output', value: { received: input1 } }, '*');
});
parent.postMessage({ type: 'milver-ready' }, '*'); // optional: request current inputs
```

Messages also include `block: { id, label }`. Only replies from the actual child frame are accepted, and output must be bounded JSON-compatible data. The embedded page runs with `sandbox="allow-scripts"`; the `*` message target is required for its opaque sandbox origin. URL pages must allow embedding and implement the receive protocol; arbitrary existing websites do not automatically understand block inputs.

**Block Examples** adds **Iframe · live metric** (number and color inputs; replies with the received/doubled value) and **Iframe · bar chart** (numeric vectors or CSV rows and color; replies with summary statistics). **My Projects → Iframe inputs · live embedded pages** ([JSON](examples/iframe-inputs.json)) wires both examples to sources and General viewers. The included pages work without external services. Run `node scripts/create-iframe-example.mjs` to regenerate the project. HTML, URL configuration, functions, ports and wiring travel in JSON.

In **Render → Appearance**, width, height and corner radius pair a slider with an editable number. Invalid partial numeric edits are allowed while typing and clamped on blur. **Opacity** is a percentage control saved as `data.visuals.opacity` from 0 to 1; it affects the whole block and is retained in publication exports. Code can control it using `setProperty('visuals.opacity', 0.5)`, which locks both inspector controls until ownership is released.

**Color selectors** provide preset swatches and a separate custom color well for fill, ink, stroke, shadow and wires. Stroke and shadow colors share a row.

**Block appearance** adds shadow (0–40 px; 0 disables), stroke width (0–12 px) and stroke color under Render → Appearance. These apply in normal/rough mode, survive JSON and saved blocks, and appear in publication exports. Code can own them with `setProperty('visuals.shadow', 12)`, `setProperty('visuals.strokeWidth', 2)` and `setProperty('visuals.strokeColor', '#2563eb')`, and `setProperty('visuals.shadowColor', '#1971c2')`; owned inspector controls are locked.

**Browser MCP control** (robot toolbar button) exposes the editor through native WebMCP where supported, `window.milverMcp`, and a browser-local MCP JSON-RPC MessagePort transport. Tools cover projects, blocks, code/render/state, libraries, nested canvases/ports, connections, history, customization, runtime, saved items, exports and all rendered UI controls. No backend is required. External MCP clients need a browser connector; the static site does not serve `/mcp`. See [connection examples and complete tool coverage](docs/browser-mcp.md).


The deployed site publishes **`/docs/browser-mcp/`** (full connection guide), **`/mcp/`** (AI connection discovery), **`/mcp/connection.json`** (machine-readable instructions), and **`/llms.txt`** / **`/llms-full.txt`**. Keep any deployment base prefix when using these paths. The guide and discovery pages are static HTML readable without JavaScript. `/mcp/` is informational, not a Streamable HTTP endpoint; it directs clients to the browser connection methods. These documents are generated from [the connection guide](docs/browser-mcp.md) by the Vite build and are served in development too.


MCP clients can retrieve generated project HTML directly with `milver_export({format: "html", download: false})` through the tools API. Read `structuredContent.text` (or `result.structuredContent.text` over JSON-RPC) for the complete HTML, with `filename` and `mimeType` alongside it. HTML defaults to the entire project including nested canvases; use `options.scope: "current"` for one canvas. This produces the standalone viewer with live JavaScript/JSX block rendering and connected logic. JSON exports retain the editable project definition.


HTML export includes the saved render function for every JavaScript/math viewer block, rather than a “JS module” placeholder. React/shadcn, bundled math and the computation runtime are embedded once in the file; each block executes in an opaque `sandbox="allow-scripts"` iframe. Inputs propagate through wires and parent interfaces, and source buttons/sliders can update the exported visuals. Saved state initializes the export; later interactions stay in the publication and do not edit the original project. Libraries imported by URL and remote iframe content still require a network connection. For a sandboxed embedding, use `<iframe src="project.html" sandbox="allow-scripts"></iframe>`; a sandbox without script permission prevents rendering. SVG remains a structural vector export. Screenshot, Video and GIF capture the running tab through the export dialog.


All blocks expose consistent Code and Render tabs, including older constants, gain/sum blocks, parent interfaces and shared computations. Blocks whose visuals/routing are handled by the project runtime show their function sections in grey. **Enable render function** persists as `data.renderEnabled`; disabling it keeps the original render source and continues executing Code/outputs. Hiding Mask content also greys its Render editor. Source `setValue()` updates controls immediately and saves the change through the parent bridge; acknowledgements do not reset controls or duplicate outputs. Canvas controls activate on double-click or Enter, while published HTML controls are interactive immediately. Published controls are positioned HTML iframes alongside SVG geometry, avoiding browser interaction problems inside SVG foreign objects.

**Block Examples → Matrix activation controls** is the two-slope matrix example: Code computes the output and defines `actions.setSlope`, while the JSX Render function contains the matrix preview and α/β sliders. Both slopes persist in state. It is also wired to a General viewer in the Interactive blocks project. No example's Code function writes `innerHTML` or constructs DOM elements.


Use `defineProperty(name, options)` inside either Code or Render to expose internal parameters in **Properties → Custom properties**. It returns the saved value immediately, falling back to `default` on first use. Changing a field reruns Code and updates Render. Definitions and values are saved in `data.propertyFields` and `data.parameters`, including JSON exports and My Blocks. Repeated declarations preserve the user's value; a changed definition resets a value only if it is no longer valid.

```jsx
// Code
const gain = defineProperty('gain', {
  type: 'number', label: 'Gain', default: 2, min: 0, max: 100, step: 0.1
});
emit((inputs.input1 ?? 0) * gain);

// Render
const accent = defineProperty('accent', {
  type: 'color', label: 'Accent', default: '#1971c2'
});
return <strong style={{ color: accent }}>{String(state.result ?? '')}</strong>;
```

Supported types are `number` (`min`, `max`, `step`), `text`, `boolean`, `color` (six-digit hex), and `select` (`options: ['Small', 'Large']`). Every field requires `type` and `default`; `label` is optional. Names must be unique JavaScript-style identifiers per block, with up to 64 fields. Code and Render share the same names and can also read saved values through `block.parameters`. Declare fields unconditionally with stable options. Existing fields remain saved if their declaration is removed; remove both the field and its parameter in Block JSON to delete them.

### Sketch mode and quick value edits

Use **Excalidraw mode** in the top toolbar or Appearance panel (the same setting previously called Rough mode) to switch the entire project to rough outlines, white-backed rough circular ports, hidden type headers, and labels below blocks. Left-panel miniatures use matching rough outlines and keep their icons. Switch it off to restore each block's visibility settings. The mode is saved in JSON backups and respected by visual exports.

Double-click a String, Boolean, Number, Vector, Matrix, or Tensor block to edit its value directly. Press Enter or click outside to save and trigger its normal code/render flow; Shift+Enter inserts a newline and Escape cancels. Code-controlled values remain locked.

### Simple block library

**Data types** contains Number, Boolean, String, Vector, Matrix and Tensor. **Controls** contains Slider, Selector and Button. **Data sources** contains Text and CSV. Operators, JavaScript blocks, viewers and structure remain in their own sections. These same category names appear in block breadcrumbs and the inspector; existing JSON projects keep their original recipe IDs.

Run `npm run test:capture` after `npx playwright install chromium` to verify real tab-based PNG/video/GIF export, live JavaScript updates, cancellation cleanup and library grouping. FFmpeg/ffprobe is required for media validation. `MILVER_CAPTURE_QA_DIR=/tmp/milver-capture npm run test:capture` keeps screenshots and recordings for visual review.

Programmatic `milver_export` PNG/GIF responses remain structural diagram renders. Live tab screenshots, videos and GIFs use the Export dialog because the browser requires a user gesture and sharing permission.

### Canvas navigation

Simulation controls share the lower canvas toolbar with Select, Pan, Undo and Redo. The hierarchy/Home control appears when the project contains a parent block and remains available inside nested canvases. Pan is a one-gesture tool: completing a drag returns to Select; clicking Zoom or Fit does not consume Pan mode.

### Program modes and learning blocks

The mode button beside **milver** selects **All blocks**, **Math**, **ML / AI**, or **Other**.
Modes filter the searchable block palette; switching modes preserves the graph,
connections, and editable block code. The selected mode is remembered locally.
Blocks from different modes can be connected in the same project. **My Blocks**
remains available in every mode for saved custom definitions.

Math includes scalar arithmetic, function definitions, derivatives, antiderivatives,
definite integrals, and vector/tensor operators. The primary workflow is
**Polynomial → Derivative or Integral → Plot function**, branching the Polynomial
into a second plot to compare the original. Function-specific settings and constants
live in the source's Properties. Coefficients use ascending powers: `[1,2,3]`
means `1 + 2x + 3x²`.

The **Sampled calculus** compatibility group retains point/coefficient operations:
Polynomial samples emits `[x,y]` pairs; Polynomial derivative samples emits exact
derivative coefficients plus sampled points; Polynomial area samples emits a
trapezoidal signed area and sampled points. Sample function and sampled numerical
operators also remain available. Solve equation accepts a linear or quadratic
coefficient vector and emits its real roots.

ML / AI includes tensor operations, ReLU, sigmoid, tanh, GELU, softmax, tokenizers,
embedding lookup, linear projections, normalization, and single-head scaled
attention. Transformer components are prototypes; they do not train a model.
Each inserted recipe retains editable `run()` and `render()` functions in project
JSON. Operator descriptions explain their formulas, broadcasting, and assumptions;
Code help displays these explanations beside the editable source. Shared tensor
operations use the editable `tensorMath` library in Libraries.

To extend the platform:

1. Define a recipe with a stable ID, label, category, description, default Parameter,
   input/output counts, `source` logic, and `render` function. Use
   `src/learning-recipes.ts` as a small, self-contained example. Register it in
   `src/js-recipes.ts`. Inputs are `inputs.input1`, etc.; publish with
   `emit(result, 'output1')`. Keep the calculation in Code and the visualization in Render.
2. Add the recipe ID to one or more groups in `src/block-modes.ts`. New categories
   appear automatically in All blocks. Prepared blocks live in the mode palettes;
   My Blocks contains your saved definitions and projects. A recipe can belong to
   multiple modes without duplicating its logic.
3. Add a mode object (`id`, `label`, `description`, `groups`) to `blockModes`.
   The selector renders from this registry. Modes do not change runtime behavior
   or impose restrictions on existing graphs.
4. Verify calculations, invalid inputs, port mappings, and JSON round trips. Run
   `npm test` and `npm run build`.

For a toolkit without repository changes, customize a Module block's ports,
Parameter, Code, and Render, then save it to My Blocks.


### Worked examples: start simple, then scale

Open **Examples** in the library (or the **Open … examples** button in Blocks).
Examples are filtered by mode and ordered by difficulty. Opening a lesson replaces
its canvas; Undo restores the previous graph.

Math starts with four-block derivative and integral workflows, then introduces
function-specific constants, LaTeX conversion, definite areas, and animated 2D/3D
matrix composition. All function settings are edited in Properties; follow the
numbered blocks and compare the separate original/result plots.

ML / AI progresses through **A single neuron**, **A sigmoid classifier**, and
**Train a linear model**, then the prepared tokenization, attention, transformer,
and nested NanoGPT projects. Classification uses hand-set weights; regression
actually learns parameters. The training recipe implements batch gradient descent
in readable JavaScript, emits its model, prediction points, and loss history, and
restarts from zero on each run. Change the training data, `learningRate`, or `steps`
to compare reproducible experiments. MSE checks matching tensor shapes. Keep rates
small or scale your data if training diverges.

Prepared LaTeX lives in Math; the matrix activation example lives in ML / AI.
**Other** contains UI, iframe, timing, and Three.js blocks. The worked lessons are
constructed in `src/learning-examples.ts`, using the same recipes as the palette.
Their graphs, values, rendering, connections, and live export configuration are
covered by tests.

### Readable block code, parameters, and mathematical functions

Prepared block functions are formatted with Prettier (spacing, indentation, and
line breaks). Code and Render editors also have a **Format** action. Recipe authors
can run `npm run format:blocks`; development, tests, and production builds regenerate
`src/prepared-code.json` from the recipe definitions. Fingerprints prevent a stale
formatted copy from replacing an edited recipe.

For a pure calculation, return its result. The runtime publishes that value,
stores it as `state.result`, and updates Render. For several outputs, return an
object keyed by output variable names. Event-driven controls can still use
`emit`, `actions`, and `onCleanup`. Keep visual markup, plotting, controls, and
layout in Render; put the calculation and its domain helpers in Code.

**Properties → Parameters → Add** creates number, text, boolean, color, select,
or JSON fields. Fields can be edited and removed. JSON supports arrays and objects
such as model weights. There is no fixed 64-field limit; normal document and message
size limits still apply. Values, schemas, saved blocks, and JSON exports preserve
these fields. The old Fallback value remains available for earlier recipes.

Declare the same fields programmatically above `run()`:

```js
// Parameter declarations are separate from the calculation.
defineParameters({
  gain: { type: 'number', label: 'Gain', default: 2, min: 0 },
  offset: { type: 'number', label: 'Offset', default: 1 },
});

function scale(x, gain, offset) {
  return x * gain + offset;
}

function run({ inputs, parameters }) {
  return scale(inputs.input1 ?? 0, parameters.gain, parameters.offset);
}
```

`defineParameter(name, field)` declares one field. `parameters` always reads current
values, including after editing Properties. `defineProperty` remains compatible
with existing blocks; its immediate return value is a snapshot, so read
`parameters.name` inside `run()` rather than capturing that scalar at the top level.
Fields declared in code are recreated on restart; remove their declaration as well
as their Properties field to remove them permanently.

Math mode includes **Polynomial**, **Function definition**, **Derivative**,
**Integral**, **Plot function**, and **Definite integral**. Define functions as expressions such as
`sin(x)`, `x^3 + exp(x)`, or `a*x^2`. Add numeric constants to the function definition's
Properties; they travel with the definition. The bundled math.js API is available as `math` in Code;
`calculus` provides sampling and trapezoidal integration helpers. Differentiation
is symbolic; definite integration is numerical. Sampling requires a finite scalar
function over the chosen interval, so adjust bounds around discontinuities.

**Plot function** starts with empty axes. In **Properties → Inputs & outputs**, click **+ Input** to add another trace, then connect a function to that port. Each connected input has its own color; multiple traces share axes and show a legend using port names. Disconnecting an input removes its trace. The points output remains a single points array for one trace and becomes an array of points arrays for multiple traces.

The bundled function-plot library supplies axes, ticks, a grid, coordinate tips,
zoom, clipping, resizing, and shaded integral regions. Render can use
`<MathPlot expression="sin(x)" domain={[-5, 5]} />` or
`<MathPlot points={state.points} shade />`. Use `<MathPlot traces={[{ expression: "x^2", label: "Original" }, { expression: "2*x", label: "Derivative" }]} />` to share axes between traces. Double-click a canvas block to interact
with its plot, as with other controls. The same component powers the prepared
function, line, scatter, and training-loss plots and is packaged in standalone
live HTML exports. The fourth Math lesson demonstrates the full symbolic pipeline.

### Simple function and matrix workflows

In **Math → Examples**, lessons 1 and 2 use two matching rows:

```text
Polynomial ─────────→ Expression viewer: f(x) ──→ Plot function
     └→ d/dx ───────→ Expression viewer: f′(x) ─→ Plot function
```

Replace Derivative with **Integral** for the antiderivative workflow. Polynomial
has no input ports: edit its coefficient list in **Properties**. `[0,0,1]` defines
`x²`; `[0,0,0,1]` defines `x³`. Derivative has an order property, and Integral has
an integration constant `C`. Both output functions that plug into Plot function.
**Definite integral** is a separate operator for numeric signed area and sampled
points. Connect its area output to Expression viewer and its points output to Area plot.

Function wires now carry a JSON definition with `kind: 'function'`, expression,
variable `x`, and finite numeric constants. A Function definition such as
`a*sin(x)` gets `a` from its own Properties. The derivative, integral, and plots
inherit that value; coefficients are not additional graph inputs and constants
do not need to be repeated in downstream blocks. Plot bounds and sampling remain
plot Properties. Plain expression strings from earlier projects still work.

**LaTeX to function** converts an input string (or its LaTeX Property when unwired)
into the same function signal. The fourth lesson sets `\frac{x^{3}}{3}` in the parser’s Properties, then
branches through separate expression viewers to original and derivative plots.
An optional String source can also feed its LaTeX input. Supported common notation includes fractions, roots, powers, elementary
functions, and an optional `f(x)=` prefix. Use explicit `\cdot` for named-constant
multiplication. Unsupported TeX commands or implicit equations report an error;
this block parses scalar math notation, not arbitrary LaTeX documents. Nerdamer
provides the LaTeX conversion and symbolic antiderivatives. Some functions do not
have a supported symbolic antiderivative; use Definite integral for numeric areas.

The two **Linear algebra** examples use matrix definitions, a matrix product,
and animated 2D/3D views. Matrix values live in their source Properties. `AB`
means “apply B first, then A,” using column vectors. Views show the original unit
square/cube as dashed edges, the transformed shape, colored basis vectors, and
the determinant (signed area/volume scaling). Double-click a viewer to use **Play**
or the progress scrubber; drag a 3D view to rotate its orthographic camera. The
underlying transformation calculation is independent of the visualization and
is exposed as an output for further blocks. Rendering uses portable SVG geometry,
so the examples also work in standalone live HTML without a WebGL dependency.

Earlier coefficient/sampling blocks remain in **Sampled calculus** with explicit
sample labels. For function → calculus → plot workflows, use **Functions & calculus**.


### Operators, expressions, and plots have separate roles

Operator blocks render only the operation symbol: `d/dx`, `∫`, `+`, `×`, `AB`,
`σ`, and so on. Their code and output signals are unchanged. Polynomial definitions display their actual expression, such as `f(x) = x²`.
This definition is distinct from a calculation operator: Derivative and Integral
still display only their operation symbols.

Use **Expression viewer** to show a function formula, scalar, vector, or matrix.
Set **Expression name** in Properties to `f(x)`, `f'(x)`, `F(x)`, `A`, or another
label. The viewer passes its input through unchanged, including function constants,
so it can sit directly before a plot. **Plot function** draws a function;
**Area plot** shades sampled points from a definite integral. Numeric integration
therefore uses separate operation, value, and shaded-view blocks.

The first examples use aligned original/result rows. Matrix-product examples put
an expression viewer after `AB`, and ML examples put value viewers after their
symbol-only operators. Existing stock render functions are recognized by their
original fingerprints and upgraded on load; user-written render functions remain
untouched. Earlier projects keep their calculations, ports, and parameters.

The **ML / AI → Examples → A single neuron** lesson includes matching before/after
ReLU plots. Both use the weighted input `z` on the horizontal axis and the same
axis range. The before plot shows the identity reference; the after plot shows
`max(0,z)`. Orange markers use the actual connected weighted signal and ReLU output.
Move the input slider across zero to see negative values clip to zero while
positive values pass through. The reusable **Signal comparison plot** viewer lets
you choose its reference curve and axis limits in Properties.
