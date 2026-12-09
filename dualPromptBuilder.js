// ExactApp Cloner v2.0 — 1:1 Copy-to-Copy UI & Multi-Subsystem Business/Server Logic Dual-Prompt Compiler
//
// Compiles TWO ultra-high-precision, cross-referenced Master Prompts (plus modular subsystem slices for massive apps):
//   PROMPT 1 (`prompt1UiDesign`):
//     1:1 Copy-to-Copy Visual Clone Prompt — Verbatim :root CSS Variables, @property Houdini, @font-face,
//     External Fonts, @keyframes, Matched Author & CSS-in-JS Rules, Deduplicated `[data-ea-id]` Computed
//     CSS Baselines + ::before/::after Pseudo-Elements, Full Lossless Clean DOM (with 100% <svg> icons/defs,
//     Shadow DOM & Same-Origin <iframe> Editable Stages), Auto-Pinned Transient Popovers/Menus/Modals,
//     and ExactMotion Hover Enter/Exit Cascades & Entrance Physics.
//   PROMPT 2 (`prompt2CoreLogic`):
//     Complete Internal Business, Editor, Canvas & Backend Logic Prompt — Property-Inspector Binding Matrix,
//     Canvas Camera/Pan/Zoom/Selection/Resize/Layer-Tree/Undo-Redo Engine, Iframe/Worker/DragDrop/Clipboard
//     Protocols, External State Stores (Zustand/Redux/Query/Pinia) + Custom Reducers, Acorn AST Extracted
//     Domain Algorithms, Verbatim Event Handlers + Depth-3 Lexical Closures, Full Backend API/GraphQL/RSC/
//     WebSocket/SSE/RBAC/Database Architecture, and Super Live-Mode Causal State-Diff Transcript.

(function () {
  var NS = (globalThis.__ExactApp = globalThis.__ExactApp || {});
  if (NS.DualPromptBuilder && NS.DualPromptBuilder.version === "2.0.0") return;

  function fenced(lang, text) {
    var s = String(text || "");
    var fence = "```";
    while (s.indexOf(fence) !== -1) fence += "`";
    return fence + (lang || "") + "\n" + s + "\n" + fence;
  }

  function jsonBlock(obj, maxChars) {
    var raw = "";
    try { raw = JSON.stringify(obj, null, 2) || "{}"; } catch (_) { raw = "{}"; }
    if (maxChars && raw.length > maxChars) {
      raw = raw.slice(0, maxChars) + "\n  /* ...JSON capped at " + Math.round(maxChars / 1000) + " KB... */\n}";
    }
    return fenced("json", raw);
  }

  function clipText(str, maxChars, label) {
    var s = String(str || "");
    if (!maxChars || s.length <= maxChars) return s;
    return s.slice(0, maxChars) + "\n/* ... " + (label || "block") + " capped at " + maxChars + " chars ... */";
  }

  function compactCssRules(rules, maxChars, sep) {
    if (!Array.isArray(rules) || !rules.length) return "";
    var separator = sep || "\n";
    var out = [];
    var used = 0;
    for (var i = 0; i < rules.length; i++) {
      var r = String(rules[i] || "").replace(/url\((['"]?)data:[^)]{200,}\1\)/g, "url(/* data-uri */)");
      if (r.length > 2200) r = r.slice(0, 2200) + " /* ...rule clipped... */ }";
      if (used + r.length > maxChars) break;
      out.push(r);
      used += r.length + separator.length;
    }
    return out.join(separator);
  }

  // Fair-share multi-view budget allocator (ported from ExactMotion v3.1): short views donate unused budget
  // to massive workbench views so no view or auto-pinned popover is ever starved!
  function allocateFairBudgets(lengths, totalBudget) {
    var order = lengths.map(function (_l, i) { return i; }).sort(function (a, b) { return lengths[a] - lengths[b]; });
    var budgets = new Array(lengths.length);
    var remaining = totalBudget;
    for (var k = 0; k < order.length; k++) {
      var idx = order[k];
      var share = Math.floor(remaining / (order.length - k));
      var take = Math.min(lengths[idx], share);
      budgets[idx] = Math.max(share, take);
      remaining -= take;
    }
    return budgets;
  }

  function targetStackHeadline(targetStack) {
    if (targetStack === "react-vite") {
      return "React 19 + TypeScript + Vite + Tailwind CSS + Zustand + TanStack Query + Node.js/Hono Backend + Prisma";
    }
    if (targetStack === "standalone-html") {
      return "Modular Vanilla HTML5 + CSS3 Custom Properties + ES Modules + Canvas/GSAP + Node/Local Persistence";
    }
    return "Next.js (App Router) + TypeScript + Tailwind CSS + Radix UI Primitives + Framer Motion / GSAP + Zustand + TanStack Query + Route Handlers / Server Actions + Prisma / PostgreSQL";
  }

  // ===========================================================================
  // PROMPT 1 v2.0: 1:1 COPY-TO-COPY UI, CSS BASELINE, POPOVERS & EXACTMOTION
  // ===========================================================================
  function compilePrompt1UiAndMotion(session) {
    var lines = [];
    var stackDesc = targetStackHeadline(session.targetStack);
    var tokens = session.designTokens || {};
    var shell = session.appShell || {};
    var views = session.capturedViews || [];
    var micro = session.microInteractions || {};
    var bridge = session.latestBridge || {};
    var archetypes = (bridge.archetypes && bridge.archetypes.detectedArchetypes) || ["Interactive Web Application"];
    var motionEngines = bridge.motionEngines || {};
    var framerNodes = (bridge.frameworkAndStores && bridge.frameworkAndStores.framerMotionNodes) || [];

    var extraViews = Math.max(0, views.length - 1);
    function scaled(base, perExtra, max) {
      return Math.min(max, base + perExtra * extraViews);
    }

    lines.push("# PROMPT 1 OF 2 — Exact 1:1 Copy-to-Copy Web App UI, Verbatim CSS Baseline, Transient Popovers & ExactMotion Specification");
    lines.push("");
    lines.push("> **STRICT 1:1 COPY-TO-COPY MANDATE:** Build a **pixel-accurate, copy-to-copy 1:1 clone** of the live web application's UI, multi-panel workbench geometry, vector `<svg>` icons, typography, hairlines, dark/light surfaces, transient popovers/menus/modals, and micro-interactions/animations captured below. **Do NOT invent generic SaaS styling or omit secondary inspector controls.** Every `[data-ea-id]` element in this prompt wires directly into the internal business logic, property-editor bindings, canvas engine, state stores, and backend APIs in **Prompt 2**.");
    lines.push("");

    if (session.customInstructions && session.customInstructions.trim()) {
      lines.push("## User Cloning Goal & Custom Directives");
      lines.push("> " + session.customInstructions.trim().replace(/\r?\n/g, "\n> "));
      lines.push("");
    }

    var regularViewsCount = views.filter(function (v) { return !v.isTransientOverlay; }).length;
    var transientCount = views.filter(function (v) { return v.isTransientOverlay; }).length;

    lines.push("## 0. Target Stack & Captured Workbench Inventory");
    lines.push("- **Target Stack:** `" + stackDesc + "`");
    lines.push("- **Source Application:** " + (session.appTitle || "Web Application") + " (`" + (session.startUrl || "") + "`)");
    lines.push("- **Detected Archetype(s):** " + archetypes.map(function (a) { return "`" + a + "`"; }).join(", "));
    lines.push("- **Captured Workbench Views (`" + regularViewsCount + "`) & Auto-Pinned Transient Popovers/Modals (`" + transientCount + "`):** " + views.map(function (v) { return "`" + v.viewTitle + "`"; }).join(", "));
    lines.push("");

    // SECTION 1: MASTER WORKBENCH SHELL & MULTI-PANEL GEOMETRY
    lines.push("## 1. Master Application Shell & Multi-Panel Workbench Geometry");
    lines.push("Match the exact pixel widths/heights, flex/grid tracks, 1px panel dividers, fixed/sticky bars, inner scroll containers, and `z-index` planes below:");
    lines.push(jsonBlock(shell, 22000));
    lines.push("");

    // SECTION 2: VERBATIM DESIGN TOKENS, :root VARIABLES, @property, @font-face & MATCHED CSS
    lines.push("## 2. Verbatim Design System Tokens, `:root` Variables, `@property` Houdini, Fonts & Author CSS");

    if (tokens.externalFontLinks && tokens.externalFontLinks.length) {
      lines.push("### 2.1 External Font Stylesheets");
      tokens.externalFontLinks.forEach(function (href) {
        lines.push('- `<link rel="stylesheet" href="' + href + '">`');
      });
      lines.push("");
    }

    lines.push("### 2.2 Theme Context, Color Palette, Typography Scale, Radii, Shadows & Glass Filters");
    lines.push(
      jsonBlock(
        {
          themeContext: tokens.themeContext,
          colorPalette: tokens.colorPalette,
          typographyScale: tokens.typography ? tokens.typography.elementScale : {},
          detectedFontFamilies: tokens.typography ? tokens.typography.detectedFontFamilies : [],
          radiiScale: tokens.radiiScale,
          elevationShadows: tokens.elevationShadows,
          backdropGlassFilters: tokens.backdropGlassFilters,
          mediaBreakpoints: tokens.mediaBreakpoints
        },
        22000
      )
    );

    var varKeys = Object.keys(tokens.cssCustomProperties || {});
    if (varKeys.length > 0) {
      lines.push("");
      lines.push("### 2.3 Verbatim `:root` CSS Custom Properties (`" + varKeys.length + "` tokens)");
      var varCss = [":root {"];
      for (var vk = 0; vk < Math.min(varKeys.length, 220); vk++) {
        varCss.push("  " + varKeys[vk] + ": " + tokens.cssCustomProperties[varKeys[vk]] + ";");
      }
      varCss.push("}");
      lines.push(fenced("css", varCss.join("\n")));
    }

    var atRules = []
      .concat(tokens.houdiniProperties || [])
      .concat((tokens.typography && tokens.typography.fontFaceRules) || [])
      .concat(Object.keys(tokens.keyframes || {}).map(function (k) { return tokens.keyframes[k]; }));
    if (atRules.length > 0) {
      lines.push("");
      lines.push("### 2.4 `@property` Houdini, `@font-face` & `@keyframes` Definitions");
      lines.push(fenced("css", compactCssRules(atRules, 20000, "\n\n")));
    }

    if (tokens.matchedAuthorCssRules && tokens.matchedAuthorCssRules.length > 0) {
      lines.push("");
      lines.push("### 2.5 Matched Author & CSS-in-JS Rules (`@media` / `@container` / `@layer` Preserved)");
      lines.push(fenced("css", compactCssRules(tokens.matchedAuthorCssRules, scaled(26000, 8000, 58000), "\n")));
    }

    // SECTION 3: EXACTMOTION MICRO-INTERACTIONS, HOVER CASCADES, WAAPI & POPOVER REVEAL PHYSICS
    lines.push("");
    lines.push("## 3. ExactMotion Micro-Interactions, Hover Cascades, WAAPI Keyframes & Transient Layer Reveals");
    lines.push("Replicate every hover enter/exit delta, child icon/label hover cascade, focus ring, active press scale, and transient popover/menu/modal entrance animation below:");

    if (micro.autoPinnedOverlayReveals && micro.autoPinnedOverlayReveals.length > 0) {
      lines.push("");
      lines.push("### 3.1 Transient Popover, Menu, Dropdown & Modal Entrance Choreography (`trigger -> firstFrame -> settled`)");
      lines.push("Each overlay below starts closed, opens on the same URL from `revealMetadata.trigger`, transitions from `stateAtFirstFrame` to `stateWhenSettled` using `entranceAnimations`, and reverses cleanly on Escape / outside-click / toggle:");
      lines.push(jsonBlock(micro.autoPinnedOverlayReveals, 20000));
    }

    if (micro.probedHoverDeltasAndCascades && micro.probedHoverDeltasAndCascades.length > 0) {
      lines.push("");
      lines.push("### 3.2 Measured Hover Enter/Exit Visual Deltas & Descendant Child Cascades");
      lines.push(jsonBlock(micro.probedHoverDeltasAndCascades, 20000));
    }

    if (tokens.interactiveCssStateRules && tokens.interactiveCssStateRules.length > 0) {
      lines.push("");
      lines.push("### 3.3 Native CSS `:hover`, `:focus-visible`, `:active`, `[data-state]` & `[aria-selected]` Rules");
      lines.push(fenced("css", compactCssRules(tokens.interactiveCssStateRules, scaled(18000, 5000, 38000), "\n\n")));
    }

    if (
      (micro.observedLiveTransitions && micro.observedLiveTransitions.length) ||
      (micro.observedLiveKeyframeAnimations && micro.observedLiveKeyframeAnimations.length) ||
      (micro.activeWaapiAnimations && micro.activeWaapiAnimations.length) ||
      framerNodes.length ||
      (motionEngines.detectedLibraries && motionEngines.detectedLibraries.length)
    ) {
      lines.push("");
      lines.push("### 3.4 Live Transitions, Web Animations API (`getAnimations`), Framer Motion & GSAP Timelines");
      lines.push(
        jsonBlock(
          {
            liveTransitions: micro.observedLiveTransitions,
            liveKeyframeAnimations: micro.observedLiveKeyframeAnimations,
            waapiAnimations: micro.activeWaapiAnimations,
            motionEngines: motionEngines,
            framerMotionNodes: framerNodes
          },
          22000
        )
      );
    }

    var shaderCanvases = ((bridge.archetypes && bridge.archetypes.canvasAndSceneEngines) || []).filter(function (c) {
      return c.webglShaders && c.webglShaders.length;
    });
    if (shaderCanvases.length) {
      lines.push("");
      lines.push("### 3.5 WebGL GLSL Shaders");
      lines.push(jsonBlock(shaderCanvases, 16000));
    }

    // SECTION 4: 1:1 MULTI-VIEW, IFRAME STAGE & AUTO-PINNED OVERLAY DOM + DEDUPLICATED COMPUTED BASELINES
    lines.push("");
    lines.push("## 4. Exact 1:1 Multi-View, Stage `<iframe>` & Auto-Pinned Overlay DOM + Deduplicated Computed CSS Baselines");
    lines.push("Every captured workbench view, tab, pinned panel, and auto-pinned transient popover is provided below with **(A) its deduplicated `[data-ea-id]` computed CSS & `::before`/`::after` baseline** (guaranteeing 1:1 pixel accuracy even for CSS-in-JS components) and **(B) its lossless clean HTML** (preserving full `<svg>` vector icons, `<defs>`, live input values, Shadow DOM, and same-origin editable `<iframe>` stages). **Build ALL `" + views.length + "` captured blocks:**");

    var totalDomBudget = scaled(64000, 26000, 175000);
    var totalStyleBudget = scaled(32000, 14000, 95000);

    var domLengths = views.map(function (v) { return (v.domExactHtml || "").length; });
    var styleStrings = views.map(function (v) {
      var cb = v.computedBaseline || { elementStyles: [], pseudoStyles: [] };
      var combinedRules = (cb.elementStyles || [])
        .concat(cb.pseudoStyles || [])
        .concat(v.scopedMatchedRules || [])
        .concat(v.scopedHoverRules || [])
        .concat(v.shadowStyles || []);
      return combinedRules.join("\n\n");
    });
    var styleLengths = styleStrings.map(function (s) { return s.length; });

    var domShares = allocateFairBudgets(domLengths, totalDomBudget);
    var styleShares = allocateFairBudgets(styleLengths, totalStyleBudget);

    for (var i = 0; i < views.length; i++) {
      var v = views[i];
      lines.push("");
      lines.push(
        "### 4." + (i + 1) + " Block #" + (i + 1) + " of " + views.length + ": `" + v.viewTitle + "`" +
        (v.isTransientOverlay ? " *(Auto-Pinned Transient Overlay)*" : v.isScopedComponent ? " *(Pinned 1:1 Component)*" : "")
      );
      lines.push("- **View Key:** `" + v.viewKey + "` | **Root:** `" + v.targetSelector + "` | **URL:** `" + v.url + "`");

      if (styleStrings[i]) {
        lines.push("");
        lines.push("#### 4." + (i + 1) + "A. Deduplicated `[data-ea-id]` Computed CSS & Pseudo-Element Baseline");
        lines.push(fenced("css", clipText(styleStrings[i], styleShares[i], "View #" + (i + 1) + " computed CSS")));
      }

      lines.push("");
      lines.push("#### 4." + (i + 1) + "B. Clean 1:1 Cloned HTML (Vector `<svg>` Icons & Form Values Preserved)");
      lines.push(fenced("html", clipText(v.domExactHtml || "", domShares[i], "View #" + (i + 1) + " HTML")));

      if (v.iframeStages && v.iframeStages.length > 0) {
        lines.push("");
        lines.push("#### 4." + (i + 1) + "C. Embedded Same-Origin `<iframe>` Editable Stage / Artboard Blueprint");
        lines.push(jsonBlock(v.iframeStages, 26000));
      }
    }

    // SECTION 5: STRICT 1:1 CONTRACT
    lines.push("");
    lines.push("## 5. Strict 1:1 Copy-to-Copy Implementation Contract");
    lines.push("1. **Zero Visual Approximation:** Use the exact CSS custom properties (2.3), matched rules (2.5), and deduplicated `[data-ea-id]` computed CSS baselines (4.xA). Do not replace dark/light panels, 1px borders, recessed tracks, or custom vector `<svg>` icons with generic defaults.");
    lines.push("2. **Every Workbench Panel & Transient Overlay Is Mandatory:** Implement all `" + views.length + "` captured views, tabs, same-origin stage iframes, and auto-pinned transient menus/popovers/modals.");
    lines.push("3. **ExactMotion Fidelity:** Apply every hover delta, descendant icon/text cascade (3.2), transient overlay entrance/exit curve (3.1), and keyframe animation (2.4 / 3.4).");
    lines.push("4. **Seamless Prompt 2 Wiring:** Keep component structure and `[data-ea-id]` control hooks intact so **Prompt 2** connects the complete property-editing engine, canvas management, state stores, and backend APIs directly.");

    return lines.join("\n");
  }

  // ===========================================================================
  // PROMPT 2 v2.0: COMPLETE INTERNAL BUSINESS, PROPERTY-EDITOR, CANVAS & SERVER LOGIC
  // ===========================================================================
  function compilePrompt2CoreLogic(session) {
    var lines = [];
    var stackDesc = targetStackHeadline(session.targetStack);
    var bridge = session.latestBridge || {};
    var ast = session.astBundleReport || {};
    var proto = session.protocolReport || {};
    var transcript = session.behaviorTranscript || [];
    var coverage = session.coverageLedger || {};

    var metaFw = bridge.metaFramework || {};
    var fwStores = bridge.frameworkAndStores || {};
    var archetypes = bridge.archetypes || {};
    var appLogic = bridge.appLogic || {};
    var closures = ast.slicedClosures || {};
    var propMatrix = appLogic.propertyEditorMatrix || [];
    var domainAlgos = ast.extractedDomainAlgorithms || [];

    lines.push("# PROMPT 2 OF 2 — Complete Internal Business Logic, Property-Editing Matrix, Canvas/Scene Engine, State Stores & Backend Specification");
    lines.push("");
    lines.push("> **COMPLETE FUNCTIONAL CLONE MANDATE:** Implement **100% of the internal client-side and server-side logic** of this web application and wire it directly into the 1:1 UI built from **Prompt 1**. Every inspector property input, unit converter, canvas selection/drag/zoom/snap operation, layer-tree reparenting action, undo/redo command stack, keyboard shortcut, client state store, realtime stream, and backend API/database route must work end-to-end with **zero mock no-op stubs**.");
    lines.push("");

    if (session.customInstructions && session.customInstructions.trim()) {
      lines.push("## User Cloning Goal & Custom Directives");
      lines.push("> " + session.customInstructions.trim().replace(/\r?\n/g, "\n> "));
      lines.push("");
    }

    lines.push("## 0. System Architecture Summary & Evidence Authority Order");
    lines.push("- **Target Stack:** `" + stackDesc + "`");
    lines.push("- **Detected Archetype(s):** " + ((archetypes.detectedArchetypes || ["Web Application"]).map(function (a) { return "`" + a + "`"; }).join(", ")));
    lines.push("- **Client Meta-Framework / Bundler:** " + (((metaFw.detectedFrameworks && metaFw.detectedFrameworks.length) ? metaFw.detectedFrameworks : ["SPA / Custom Modules"]).map(function (f) { return "`" + f + "`"; }).join(", ")));
    lines.push("- **Captured Logic Inventory:** `" + propMatrix.length + "` inspector property bindings, `" + ((appLogic.functions || []).length) + "` live event handlers, `" + domainAlgos.length + "` Acorn AST domain algorithms, `" + (ast.scriptsAnalyzedCount || 0) + "` JS bundles/chunks analyzed, `" + ((proto.restApiEndpoints || []).length + (proto.graphqlOperations || []).length) + "` server API/GraphQL contracts, `" + transcript.length + "` Super Live-Mode causal interaction steps.");
    lines.push("");
    lines.push("**Authority Order:** (1) Extracted handler/reducer/domain algorithm source code & closure scopes, (2) Super Live-Mode causal `Action -> Store Diff -> Stage/DOM Mutation -> Network` transcript, (3) Property-Editor Binding Matrix & Canvas/IPC schemas, (4) Observed & AST-discovered Server API/GraphQL/RSC/WebSocket/DB contracts.");
    lines.push("");

    // =========================================================================
    // SUBSYSTEM 1: PROPERTY-EDITING & INSPECTOR CONTROL BINDING MATRIX
    // =========================================================================
    lines.push("## 1. Property-Editing & Inspector Control Binding Matrix");
    if (propMatrix.length > 0) {
      lines.push("Every property-editing control in the workbench (grouped by inspector section) is mapped below with its control type, current value, unit (`px/%/rem/vw/auto`), options/min/max constraints, React/Vue prop hints, and bound handler ID (`F1..Fn` in Section 4). Wire **every** control so editing it mutates the selected node/document model, updates the live canvas/stage, and pushes an undoable history entry:");
      lines.push(jsonBlock(propMatrix, 38000));
    } else {
      lines.push("No dedicated side-rail property inspector inputs were mounted on the active view; wire all interactive form controls and toolbar buttons using Section 4.2.");
    }

    // =========================================================================
    // SUBSYSTEM 2: CANVAS, CAMERA, SELECTION, LAYER TREE, UNDO/REDO & IPC ENGINE
    // =========================================================================
    lines.push("");
    lines.push("## 2. Canvas Management, Camera Pan/Zoom, Selection/Resize Handles, Layer Tree & Cross-Frame/Worker Protocols");
    lines.push("Implement the complete interactive workspace mechanics below (coordinate transforms `screenToWorld = (client - pan) / zoom`, hit-testing, selection box + 8 resize/rotate handles, snapping guides, draggable hierarchy/navigator tree, undo/redo transaction stack, drag-and-drop `DataTransfer` creation, custom clipboard copy/paste serialization, and `iframe` / `Worker` `postMessage` synchronization):");
    lines.push(
      jsonBlock(
        {
          detectedArchetypes: archetypes.detectedArchetypes,
          canvasCameraAndSelectionMechanics: archetypes.canvasCameraAndSelectionMechanics || undefined,
          layerAndNavigatorTree: archetypes.layerAndNavigatorTree || undefined,
          visualStageAndInspector: archetypes.visualStageAndInspector || undefined,
          nodeGraphWorkflow: archetypes.nodeGraphWorkflow || undefined,
          canvasAndSceneEngines: archetypes.canvasAndSceneEngines || undefined,
          codeAndRichTextEditors: archetypes.codeAndRichTextEditors || undefined,
          agenticStreamingUi: archetypes.agenticStreamingUi || undefined,
          ipcDragDropAndClipboardProtocols: archetypes.ipcAndDragDropProtocols || undefined,
          rafRenderLoops: appLogic.rafLoops || undefined
        },
        34000
      )
    );

    // =========================================================================
    // SUBSYSTEM 3: CLIENT STATE STORES, REDUCERS, ROUTER & LOCAL PERSISTENCE
    // =========================================================================
    lines.push("");
    lines.push("## 3. Client-Side State Stores (Zustand / Redux / TanStack Query / Pinia), Reducers, Router & Persistence");

    var allRoutes = Array.from(new Set((metaFw.discoveredRoutes || []).concat(ast.discoveredClientRoutes || [])));
    if (allRoutes.length || (metaFw.ssrBootstrapData && Object.keys(metaFw.ssrBootstrapData).length)) {
      lines.push("");
      lines.push("### 3.1 Client Router Table & SSR Hydration State");
      lines.push(jsonBlock({ discoveredRoutes: allRoutes, navigationHistory: bridge.navigationLog || [], ssrBootstrapData: metaFw.ssrBootstrapData }, 20000));
    }

    if ((fwStores.externalStores && fwStores.externalStores.length) || (fwStores.reducers && fwStores.reducers.length) || (ast.stateActionTypes && ast.stateActionTypes.length)) {
      lines.push("");
      lines.push("### 3.2 External State Stores, Selector Functions & Custom Reducer State Machines");
      lines.push(
        jsonBlock(
          {
            externalStores: fwStores.externalStores,
            customReducersWithSource: fwStores.reducers,
            astDiscoveredActionTypes: ast.stateActionTypes,
            contextProviders: fwStores.contextProviders
          },
          42000
        )
      );
    }

    if (fwStores.components && fwStores.components.length) {
      lines.push("");
      lines.push("### 3.3 Mounted Framework Component Hierarchy, Props & Hook State");
      lines.push(jsonBlock(fwStores.components, 30000));
    }

    lines.push("");
    lines.push("### 3.4 Local Persistence (`IndexedDB`, `localStorage`, `sessionStorage` & Cookie Keys)");
    lines.push(
      jsonBlock(
        {
          indexedDbDatabases: proto.indexedDbClientDatabases || [],
          webStorageSnapshot: appLogic.clientStorageSnapshot || {},
          observedStorageMutations: bridge.storageOps || []
        },
        18000
      )
    );

    // =========================================================================
    // SUBSYSTEM 4: CORE BUSINESS ALGORITHMS, SHORTCUTS, HANDLERS & CLOSURES
    // =========================================================================
    lines.push("");
    lines.push("## 4. Core Business-Logic Algorithms, Keyboard Shortcuts, Event Handlers & Depth-3 Closure Scopes");
    lines.push("Port all extracted handlers, domain algorithms, closure state variables, and helper definitions below statement-by-statement into clean, modular TypeScript (renaming minified 1-letter identifiers for clarity while keeping exact math, rounding, guards, and state transitions):");

    if (appLogic.keyboardShortcuts && appLogic.keyboardShortcuts.length) {
      lines.push("");
      lines.push("### 4.1 Global Keyboard Shortcuts & Editor Hotkeys");
      lines.push(jsonBlock(appLogic.keyboardShortcuts, 18000));
    }

    if (appLogic.bindings && appLogic.bindings.length) {
      lines.push("");
      lines.push("### 4.2 Control-to-Handler Event Wiring (`[data-ea-id]` matches Prompt 1; `fn` matches 4.3)");
      lines.push(jsonBlock(appLogic.bindings, 28000));
    }

    var fns = appLogic.functions || [];
    if (fns.length) {
      lines.push("");
      lines.push("### 4.3 Verbatim Event Handler & Global Helper Source Code");
      var fnBudget = 78000;
      var omittedFns = 0;
      for (var f = 0; f < fns.length; f++) {
        if (fnBudget <= 0) { omittedFns++; continue; }
        var fn = fns[f];
        var body = clipText(fn.source, 6000, fn.id);
        fnBudget -= body.length;
        lines.push("");
        lines.push("**" + fn.id + "**" + (fn.name ? " (`" + fn.name + "`)" : "") + (fn.locatedIn ? " — in `" + fn.locatedIn + "`" : ""));
        lines.push(fenced("js", body));
      }
      if (omittedFns > 0) {
        lines.push("");
        lines.push("- *" + omittedFns + " additional minor handlers omitted for length; covered by Section 6 live transcript.*");
      }
    }

    if (domainAlgos.length > 0) {
      lines.push("");
      lines.push("### 4.4 Acorn AST Extracted Core Domain Algorithms (Canvas Math, Undo/Command Bus, Style Compiler & Serialization)");
      var algoBudget = 48000;
      for (var a = 0; a < domainAlgos.length && algoBudget > 0; a++) {
        var alg = domainAlgos[a];
        var aSrc = clipText(alg.source, 3400, alg.name);
        algoBudget -= aSrc.length;
        lines.push("");
        lines.push("**`" + alg.name + "`** (`" + alg.category + "` — from `" + alg.bundle + "`)");
        lines.push(fenced("js", aSrc));
      }
    }

    if (closures.enclosingScopes && closures.enclosingScopes.length) {
      lines.push("");
      lines.push("### 4.5 Enclosing Lexical Closure Scopes (Shared Module State & Internal Controllers)");
      closures.enclosingScopes.forEach(function (sc, idx) {
        lines.push("");
        lines.push("**Closure Scope #" + (idx + 1) + "** (`" + sc.script + "`, encloses `" + sc.containsFunction + "`):");
        lines.push(fenced("js", clipText(sc.text, 16000, "closure scope")));
      });
    }

    if (closures.definitions && closures.definitions.length) {
      lines.push("");
      lines.push("### 4.6 Depth-3 Recursively Resolved Helper Definitions");
      var defChunks = [];
      var defBudget = 52000;
      for (var d = 0; d < closures.definitions.length && defBudget > 0; d++) {
        var def = closures.definitions[d];
        var dTxt = clipText(def.text, 5000, def.name);
        defBudget -= dTxt.length;
        defChunks.push("// " + def.name + " (used by " + def.usedBy + " in " + def.script + ")\n" + dTxt);
      }
      lines.push(fenced("js", defChunks.join("\n\n")));
    }

    if (ast.sourceMapRecovery && ((ast.sourceMapRecovery.recoveredFilePaths && ast.sourceMapRecovery.recoveredFilePaths.length) || (ast.sourceMapRecovery.recoveredKeyModules && ast.sourceMapRecovery.recoveredKeyModules.length))) {
      lines.push("");
      lines.push("### 4.7 SourceMap-Recovered Original Architecture Tree & Modules");
      if (ast.sourceMapRecovery.recoveredFilePaths && ast.sourceMapRecovery.recoveredFilePaths.length) {
        lines.push(jsonBlock({ originalSourceTree: ast.sourceMapRecovery.recoveredFilePaths }, 14000));
      }
      (ast.sourceMapRecovery.recoveredKeyModules || []).slice(0, 10).forEach(function (km) {
        lines.push("");
        lines.push("**`" + km.path + "`**");
        lines.push(fenced("ts", clipText(km.source, 6000, km.path)));
      });
    }

    if (ast.unpackedBusinessModules && ast.unpackedBusinessModules.length) {
      lines.push("");
      lines.push("### 4.8 Unpacked Webpack/Vite Business Modules (Including Background-Prefetched Lazy Chunks)");
      ast.unpackedBusinessModules.slice(0, 18).forEach(function (mod) {
        lines.push("");
        lines.push("**Module `" + mod.moduleId + "`** (`" + (mod.tags || []).join(", ") + "` — `" + mod.bundle + "`)");
        lines.push(fenced("js", clipText(mod.sourcePreview, 3000, "module " + mod.moduleId)));
      });
    }

    if ((appLogic.globalState && appLogic.globalState.length) || (appLogic.globalHelpers && appLogic.globalHelpers.length)) {
      lines.push("");
      lines.push("### 4.9 Global Window Application State & Helpers");
      lines.push(jsonBlock({ globalState: appLogic.globalState, globalHelpers: appLogic.globalHelpers }, 16000));
    }

    // =========================================================================
    // SUBSYSTEM 5: BACKEND APIS, GRAPHQL, RSC, WEBSOCKETS, RBAC & DB SCHEMA
    // =========================================================================
    lines.push("");
    lines.push("## 5. Backend API Architecture, GraphQL SDL, Server Actions, Realtime Protocols & Database Schema");
    lines.push("Implement real working backend endpoints, validation middleware, RBAC permission checks, realtime publishers, and relational database models matching every contract below:");

    lines.push("");
    lines.push("### 5.1 Authentication, RBAC Permission Gates & Zod/Yup Validators");
    lines.push(jsonBlock(proto.authAndSecurityModel || {}, 16000));

    if (proto.inferredDatabaseSchema && proto.inferredDatabaseSchema.length) {
      lines.push("");
      lines.push("### 5.2 Relational Database Schema (Prisma / SQL Tables, Columns & Foreign Keys)");
      lines.push(jsonBlock(proto.inferredDatabaseSchema, 30000));
    }

    if (proto.restApiEndpoints && proto.restApiEndpoints.length) {
      lines.push("");
      lines.push("### 5.3 REST / HTTP API Endpoints (Live Observed TypeScript/Zod Contracts + AST-Discovered Bundle Endpoints)");
      lines.push(jsonBlock(proto.restApiEndpoints, 42000));
    }

    if (proto.graphqlOperations && proto.graphqlOperations.length) {
      lines.push("");
      lines.push("### 5.4 GraphQL Operations & `.graphql` SDL Schema");
      if (proto.reconstructedGraphqlSdl) lines.push(fenced("graphql", proto.reconstructedGraphqlSdl));
      lines.push(jsonBlock(proto.graphqlOperations, 26000));
    }

    if ((proto.nextjsServerActionsAndRsc && proto.nextjsServerActionsAndRsc.length) || (proto.trpcProcedures && proto.trpcProcedures.length)) {
      lines.push("");
      lines.push("### 5.5 Next.js Server Actions (`Next-Action`), RSC Flight Payloads & tRPC Procedures");
      lines.push(jsonBlock({ nextjsServerActionsAndRsc: proto.nextjsServerActionsAndRsc, trpcProcedures: proto.trpcProcedures }, 22000));
    }

    if ((proto.webSocketProtocols && proto.webSocketProtocols.length) || (proto.sseStreamProtocols && proto.sseStreamProtocols.length)) {
      lines.push("");
      lines.push("### 5.6 Bidirectional WebSocket & Server-Sent Events (SSE) Streaming Protocols");
      lines.push(jsonBlock({ webSocketProtocols: proto.webSocketProtocols, sseStreamProtocols: proto.sseStreamProtocols }, 24000));
    }

    // =========================================================================
    // SUBSYSTEM 6: SUPER LIVE-MODE CAUSAL FLIGHT TRANSCRIPT (ACCEPTANCE TESTS)
    // =========================================================================
    lines.push("");
    lines.push("## 6. Super Live-Mode Causal Flight Transcript (Mandatory Acceptance Test Suite)");
    if (transcript.length > 0) {
      lines.push("Each entry below records a real user interaction (`click`, `pointer-drag`, `property-edit`, `shortcut/key`, `contextmenu`) paired with **(A) exact path-level State-Store / Hook diffs (`stateStoreDiffs`)** and **(B) resulting inline-style, cross-iframe stage, DOM, storage, and network mutations (`observedDomAndNetworkEffects`)**. **Replaying every step in your cloned app must yield the exact same state diffs and stage updates:**");
      lines.push(jsonBlock(transcript.slice(0, 160), 54000));
    } else {
      lines.push("No live interaction steps were recorded after analysis started; verify all interactions directly against Sections 1–5.");
    }

    lines.push("");
    lines.push("## 7. Coverage Ledger & Final Engineering Rules");
    lines.push(jsonBlock(coverage, 10000));
    lines.push("1. **Complete End-to-End Execution:** Every property input (Section 1), canvas/selection/undo tool (Section 2), state store (Section 3), shortcut/handler (Section 4), and backend API/DB model (Section 5) must be fully functional.");
    lines.push("2. **Verify Against Live State Diffs:** Trace every step in Section 6 to confirm that editing an inspector control or dragging on the canvas produces identical store mutations and stage CSS updates.");

    return lines.join("\n");
  }

  // Modular Subsystem Prompt Slices (for huge Webflow-scale apps in Clone Studio!)
  function compileSubsystemSlices(session) {
    var p1 = compilePrompt1UiAndMotion(session);
    var p2 = compilePrompt2CoreLogic(session);

    function sliceBetween(fullText, startHeading, endHeading) {
      var sIdx = fullText.indexOf(startHeading);
      if (sIdx === -1) return fullText;
      var eIdx = endHeading ? fullText.indexOf(endHeading, sIdx + startHeading.length) : -1;
      return eIdx !== -1 ? fullText.slice(sIdx, eIdx).trim() : fullText.slice(sIdx).trim();
    }

    return {
      uiShellAndTokens: "# Subsystem Slice 1A — Master Workbench Shell, CSS Tokens & Author Rules\n\n" + sliceBetween(p1, "## 1.", "## 3."),
      uiViewsAndMotion: "# Subsystem Slice 1B — ExactMotion Cascades, Auto-Pinned Popovers & 1:1 Multi-View DOM/CSS\n\n" + sliceBetween(p1, "## 3.", null),
      editorAndCanvasEngine: "# Subsystem Slice 2A — Property-Editing Matrix & Canvas/Selection/Undo/IPC Engine\n\n" + sliceBetween(p2, "## 1.", "## 3."),
      storesAndBusinessLogic: "# Subsystem Slice 2B — State Stores, Reducers, Shortcuts, Handlers & AST Domain Algorithms\n\n" + sliceBetween(p2, "## 3.", "## 5."),
      backendAndLiveTests: "# Subsystem Slice 2C — Backend APIs, Realtime Protocols, DB Schema & Live Acceptance Transcript\n\n" + sliceBetween(p2, "## 5.", null)
    };
  }

  function compileBothPrompts(session) {
    var p1 = compilePrompt1UiAndMotion(session);
    var p2 = compilePrompt2CoreLogic(session);
    return {
      prompt1UiDesign: p1,
      prompt2CoreLogic: p2,
      prompt1Kb: Math.max(1, Math.round((p1.length / 1024) * 10) / 10),
      prompt2Kb: Math.max(1, Math.round((p2.length / 1024) * 10) / 10)
    };
  }

  NS.DualPromptBuilder = {
    version: "2.0.0",
    compilePrompt1UiAndMotion: compilePrompt1UiAndMotion,
    compilePrompt2CoreLogic: compilePrompt2CoreLogic,
    compileSubsystemSlices: compileSubsystemSlices,
    compileBothPrompts: compileBothPrompts
  };
})();
