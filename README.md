# ExactApp Cloner v2.0

Manifest V3 Chrome Extension that clones **any logged-in live web application**—from massive multi-panel visual editors (**Webflow Designer, Framer, Canva, Figma-like studios**) to node-graph automation builders (**Zapier, n8n, React Flow**), streaming agentic workspaces (**Devin, Cursor-web, v0**), and SaaS dashboards—into **two 1:1 copy-to-copy AI coding prompts** (plus modular subsystem slices and a standalone `.html` visual preview).

---

## What's New in v2.0

### 1. True 1:1 Copy-to-Copy UI, CSS-in-JS & ExactMotion Fidelity (`uiDesignAndMotionAnalyzer.js`)
- **Lossless Clean DOM Extraction**: Preserves **100% of vector `<svg>` toolbar icons, `<path d="...">` shapes, and external `<defs>` (`#id` symbols/gradients/masks)**, live form control values (`input.value`, `checked`, `select`), inline `style` rules, open **Shadow DOM** trees, and embedded **Same-Origin `<iframe>` Editable Canvas Stages** (critical for Webflow/Framer/Studio artboards).
- **Verbatim Stylesheets + Deduplicated `[data-ea-id]` Computed CSS Baselines**: Extracts `:root` CSS custom properties, `@property` Houdini declarations, `@font-face` rules, external font `<link>`s, `@keyframes`, author & CSS-in-JS rules (`@media`, `@container`, `@layer` preserved), AND element-by-element deduplicated `[data-ea-id]` computed CSS + `::before`/`::after` pseudo-elements so CSS-in-JS panels clone 1:1 without guesswork.
- **ExactMotion Hover Cascades, WAAPI & Auto-Pinned Transient Popovers**:
  - Actively probes hover enter/exit visual deltas (`translate`, `scale`, `background`, `border`, `boxShadow`) and **descendant child icon/label cascades**.
  - Reads Web Animations API (`getAnimations`) keyframes, durations, and cubic-bezier/spring easings.
  - **Auto-Pins Transient Overlays in Super Live Mode**: The moment you open any dropdown, context menu, color picker, command palette, or modal, ExactApp v2.0 captures its trigger, first-frame entrance state, WAAPI keyframes, settled 1:1 HTML, and computed CSS baseline *before* you close it.
- **Standalone `.html` 1:1 Visual Preview**: Download a self-contained `.html` visual snapshot directly from the HUD, Popup, or Clone Studio.

### 2. Deep Webflow-Scale Business, Property-Editor & Canvas Engine (`pageBridge.js` + `astBundleAnalyzer.js`)
- **Property-Editing & Inspector Control Binding Matrix**: Automatically maps every inspector input, unit selector (`px/%/rem/vw/auto`), scrubbable number field, slider, segmented control, dropdown, and color picker to its section group (`Layout`, `Spacing`, `Typography`, etc.), options/constraints, React/Vue props, and bound handler function.
- **Canvas, Camera, Selection, Layer Tree & IPC Profiler**: Captures viewport pan/zoom transform matrices, selection boxes & resize handles, Navigator/Layer trees, Konva/Fabric/2D Canvas draw-call & matrix profiles, React Flow node graphs, Monaco/CodeMirror/ProseMirror models, `window.postMessage` / `Worker.postMessage` protocols, `DataTransfer` drag-and-drop schemas, and custom `Clipboard` copy/paste formats.
- **Multi-Chunk Acorn AST Domain Algorithm Extractor**: Non-blocking time-sliced AST analysis across up to **95 bundles / 38 MB** (including background-prefetched lazy chunks), automatically extracting canvas-geometry math, undo/redo command stacks, style compilers, serializers, Zod/Yup validators, RBAC permission checks, and **depth-3 recursive lexical closures**.

### 3. Super Live Mode Causal Flight Recorder (`explorationEngine.js` + `content.js`)
- Tracks clicks, **pointer-drag vectors `(dx, dy)`** (canvas drag, resize handles, number scrubbing), inspector property edits (`fromValue -> toValue`), keyboard shortcuts, context menus, and interactions **inside same-origin `<iframe>` stages**.
- Records **exact path-level State-Store / React Fiber Hook diffs (`stateStoreDiffs`)** and cross-iframe inline `style`/DOM/storage/network effects per user action, displayed live in the HUD's **Flight-Recorder Stream**.

### 4. Multi-Subsystem Slicer in Clone Studio (`studio.html`)
- Copy **Prompt 1 (1:1 Copy-to-Copy UI & Motion)** and **Prompt 2 (Complete Business, Canvas, Inspector & Backend Logic)** directly, OR use the **5 Subsystem Slice buttons** (`1A: Shell & CSS Tokens`, `1B: 1:1 Views, Popovers & Motion`, `2A: Inspector & Canvas Engine`, `2B: Stores, Handlers & AST Algos`, `2C: Backend, DB & Live Tests`) when feeding gigantic apps into an AI coding agent stage-by-stage.

---

## Install / Reload

1. Open `chrome://extensions` with **Developer mode** enabled.
2. Click **Load unpacked** (or click the **Reload ↻** icon on ExactApp Cloner if v1.0 is already loaded) and select `exactapp-cloner-v1`.
3. Reload your target logged-in web app tab, click **ExactApp Cloner v2.0**, and click **Analyze Logged-In Web App** (`Alt+Shift+W`).
