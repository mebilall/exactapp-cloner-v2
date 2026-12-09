// ExactApp Cloner v2.0 — In-Page Super Live-Mode HUD, Auto-Popover Pinner & Multi-View Session Orchestrator
//
// Coordinates v2.0 1:1 Copy-to-Copy UI + ExactMotion + Deep Business/Canvas/Property/Server Logic capture:
// - Captures full lossless clean DOM (<svg> icons/defs, forms, Shadow DOM, same-origin <iframe> stages),
//   matched CSS + CSS-in-JS rules, and deduplicated `[data-ea-id]` computed baselines across all views.
// - Super Live Mode automatically pins transient menus, popovers, dropdowns, color pickers & modals the
//   instant you open them (preserving 1:1 HTML, CSS & entrance keyframes even after they close!),
//   tracks pointer drags, cross-iframe style mutations, and exact React/Zustand/Redux state-store diffs,
//   and displays a real-time Flight-Recorder Stream inside the floating Liquid-Glass HUD.
// - Compiles Prompt 1 (Exact 1:1 Copy-to-Copy UI, CSS & Motion), Prompt 2 (Complete Business, Property-Editor,
//   Canvas & Backend Logic), AND a Standalone 1:1 Visual HTML/CSS Preview.

(function () {
  var NS = (globalThis.__ExactApp = globalThis.__ExactApp || {});
  if (NS.ContentControllerV2Installed) return;
  NS.ContentControllerV2Installed = true;

  var state = {
    mode: "IDLE", // IDLE | ANALYZING | PICKING | COMPLETED
    minimized: false,
    interactWhilePicking: false,
    busyMessage: "",
    targetStack: "nextjs-fullstack",
    enableCdp: true,
    customInstructions: "",

    sessionId: "",
    origin: location.origin,
    startUrl: location.href,
    appTitle: document.title || location.hostname,
    cdpAttached: false,
    designTokens: null,
    appShell: null,
    capturedViews: [],
    viewKeysSet: new Set(),
    latestBridge: null,
    latestCdp: null,
    astBundleReport: null,
    protocolReport: null,
    microInteractions: null,
    behaviorTranscript: [],
    coverageLedger: null,

    prompt1UiDesign: "",
    prompt2CoreLogic: "",
    standalonePreviewHtml: "",
    prompt1Kb: 0,
    prompt2Kb: 0,

    explorationMgr: null,
    transcriptRec: null,
    microRec: null,
    hoveredPickEl: null,
    beaconTargetEl: null,
    beaconLabel: "",
    beaconTimer: null,
    beaconRaf: null
  };

  var hostEl = null;
  var shadow = null;
  var beaconEl = null;
  var hoverBoxEl = null;
  var topBarEl = null;
  var hudEl = null;
  var toastEl = null;
  var toastTimer = null;
  var bridgeSeq = 0;

  function hasChromeRuntime() {
    return typeof chrome !== "undefined" && chrome && chrome.runtime && Boolean(chrome.runtime.id);
  }

  function storageGet(keys) {
    return new Promise(function (resolve) {
      if (typeof chrome !== "undefined" && chrome && chrome.storage && chrome.storage.local) {
        try {
          chrome.storage.local.get(keys, function (res) { resolve(res || {}); });
          return;
        } catch (_) {}
      }
      var out = {};
      try {
        keys.forEach(function (k) {
          var raw = localStorage.getItem("__ea_" + k);
          if (raw) out[k] = JSON.parse(raw);
        });
      } catch (_) {}
      resolve(out);
    });
  }

  function storageSet(obj) {
    return new Promise(function (resolve) {
      if (typeof chrome !== "undefined" && chrome && chrome.storage && chrome.storage.local) {
        try {
          chrome.storage.local.set(obj, function () { resolve(); });
          return;
        } catch (_) {}
      }
      try {
        Object.keys(obj).forEach(function (k) {
          localStorage.setItem("__ea_" + k, JSON.stringify(obj[k]));
        });
      } catch (_) {}
      resolve();
    });
  }

  function sendSw(payload) {
    return new Promise(function (resolve) {
      if (!hasChromeRuntime()) {
        resolve({ ok: false });
        return;
      }
      try {
        chrome.runtime.sendMessage(payload, function (resp) {
          if (chrome.runtime.lastError) resolve({ ok: false, error: chrome.runtime.lastError.message });
          else resolve(resp || { ok: true });
        });
      } catch (err) {
        resolve({ ok: false, error: String(err) });
      }
    });
  }

  function requestMainBridge(op, scopeSelector) {
    return new Promise(function (resolve) {
      var reqId = "ea_br_" + ++bridgeSeq + "_" + Math.random().toString(36).slice(2, 7);
      var finished = false;

      function onRes(ev) {
        if (finished) return;
        var parsed = null;
        try { parsed = typeof ev.detail === "string" ? JSON.parse(ev.detail) : ev.detail; } catch (_) { return; }
        if (!parsed || parsed.requestId !== reqId) return;
        finished = true;
        window.removeEventListener("__exactapp_bridge_res__", onRes);
        resolve(parsed);
      }

      window.addEventListener("__exactapp_bridge_res__", onRes);
      window.dispatchEvent(
        new CustomEvent("__exactapp_bridge_req__", {
          detail: JSON.stringify({ requestId: reqId, op: op || "full_snapshot", scopeSelector: scopeSelector || null })
        })
      );

      setTimeout(function () {
        if (finished) return;
        finished = true;
        window.removeEventListener("__exactapp_bridge_res__", onRes);
        resolve(null);
      }, 2600);
    });
  }

  function syncHostParent() {
    if (!hostEl) return;
    var openModal = null;
    try {
      var modals = document.querySelectorAll("dialog:modal");
      openModal = modals.length ? modals[modals.length - 1] : null;
    } catch (_) {}
    var home = openModal || document.documentElement || document.body;
    if (home && hostEl.parentNode !== home) {
      home.appendChild(hostEl);
      promotePopover();
    }
  }

  function promotePopover() {
    if (!hostEl || !hostEl.isConnected) return;
    if (typeof hostEl.showPopover === "function") {
      try { hostEl.hidePopover(); } catch (_) {}
      try { hostEl.showPopover(); } catch (_) {}
    }
  }

  function ensureUI() {
    if (hostEl) {
      syncHostParent();
      return;
    }
    hostEl = document.createElement("div");
    hostEl.id = "__exactapp-host";
    try { hostEl.setAttribute("popover", "manual"); } catch (_) {}
    hostEl.style.cssText = [
      "position: fixed !important",
      "inset: 0 !important",
      "top: 0 !important",
      "left: 0 !important",
      "width: 100vw !important",
      "height: 100vh !important",
      "max-width: none !important",
      "max-height: none !important",
      "pointer-events: none !important",
      "z-index: 2147483647 !important",
      "margin: 0 !important",
      "padding: 0 !important",
      "border: 0 !important",
      "background: transparent !important",
      "overflow: visible !important"
    ].join(";");

    shadow = hostEl.attachShadow({ mode: "open" });
    var style = document.createElement("style");
    style.textContent = NS.HUD_CSS || "";

    beaconEl = document.createElement("div");
    beaconEl.className = "ea-beacon";
    beaconEl.innerHTML = '<div class="ea-beacon-pill"></div>';

    hoverBoxEl = document.createElement("div");
    hoverBoxEl.className = "ea-hoverbox";
    hoverBoxEl.innerHTML = '<div class="ea-hover-tag"></div>';

    topBarEl = document.createElement("div");
    topBarEl.className = "ea-topbar";

    hudEl = document.createElement("div");
    hudEl.className = "ea-hud";

    toastEl = document.createElement("div");
    toastEl.className = "ea-toast";

    shadow.appendChild(style);
    shadow.appendChild(beaconEl);
    shadow.appendChild(hoverBoxEl);
    shadow.appendChild(topBarEl);
    shadow.appendChild(hudEl);
    shadow.appendChild(toastEl);

    syncHostParent();
    promotePopover();
    installHudDrag();
  }

  function installHudDrag() {
    var dragging = false;
    var startX = 0, startY = 0, origRight = 18, origBottom = 18;

    hudEl.addEventListener("pointerdown", function (ev) {
      var head = ev.target && ev.target.closest ? ev.target.closest(".ea-hud-head") : null;
      if (!head || (ev.target && ev.target.closest("button"))) return;
      dragging = true;
      startX = ev.clientX;
      startY = ev.clientY;
      var rect = hudEl.getBoundingClientRect();
      origRight = window.innerWidth - rect.right;
      origBottom = window.innerHeight - rect.bottom;
      ev.preventDefault();
    });

    window.addEventListener("pointermove", function (ev) {
      if (!dragging) return;
      hudEl.style.right = Math.max(8, Math.min(window.innerWidth - 260, origRight - (ev.clientX - startX))) + "px";
      hudEl.style.bottom = Math.max(8, Math.min(window.innerHeight - 80, origBottom - (ev.clientY - startY))) + "px";
    });

    window.addEventListener("pointerup", function () { dragging = false; });
  }

  function showToast(msg, durationMs) {
    ensureUI();
    toastEl.textContent = msg;
    toastEl.style.display = "block";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      if (toastEl) toastEl.style.display = "none";
    }, durationMs || 2600);
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function broadcastState() {
    var summary = buildSessionSummary();
    try { window.dispatchEvent(new CustomEvent("__exactapp_state__", { detail: summary })); } catch (_) {}
    sendSw({ type: "CAPTURE_STATE_CHANGED", state: state.mode, viewCount: state.capturedViews.length });
  }

  function buildSessionSummary() {
    var restCount = (state.protocolReport && state.protocolReport.restApiEndpoints && state.protocolReport.restApiEndpoints.length) || 0;
    var gqlCount = (state.protocolReport && state.protocolReport.graphqlOperations && state.protocolReport.graphqlOperations.length) || 0;
    var wsSseCount =
      ((state.protocolReport && state.protocolReport.webSocketProtocols && state.protocolReport.webSocketProtocols.length) || 0) +
      ((state.protocolReport && state.protocolReport.sseStreamProtocols && state.protocolReport.sseStreamProtocols.length) || 0);
    var fnCount = (state.latestBridge && state.latestBridge.appLogic && state.latestBridge.appLogic.functions && state.latestBridge.appLogic.functions.length) || 0;
    var propMatrixCount = (state.latestBridge && state.latestBridge.appLogic && state.latestBridge.appLogic.propertyEditorMatrix && state.latestBridge.appLogic.propertyEditorMatrix.length) || 0;
    var bundleCount = (state.astBundleReport && state.astBundleReport.scriptsAnalyzedCount) || 0;
    var storeCount = (state.latestBridge && state.latestBridge.frameworkAndStores && state.latestBridge.frameworkAndStores.externalStores && state.latestBridge.frameworkAndStores.externalStores.length) || 0;

    return {
      mode: state.mode,
      version: "2.0.0",
      targetStack: state.targetStack,
      enableCdp: state.enableCdp,
      customInstructions: state.customInstructions,
      appTitle: state.appTitle,
      startUrl: state.startUrl,
      cdpAttached: state.cdpAttached,
      viewsCount: state.capturedViews.length,
      endpointsCount: restCount + gqlCount + wsSseCount,
      bundlesCount: bundleCount,
      functionsCount: fnCount,
      propertyBindingsCount: propMatrixCount,
      storesCount: storeCount,
      actionsCount: state.transcriptRec ? state.transcriptRec.getActionCount() : state.behaviorTranscript.length,
      coveragePercent: (state.coverageLedger && state.coverageLedger.coveragePercent) || 0,
      prompt1Kb: state.prompt1Kb,
      prompt2Kb: state.prompt2Kb,
      hasCompiledPrompts: Boolean(state.prompt1UiDesign && state.prompt2CoreLogic)
    };
  }

  function showSpotlightBeacon(el, label) {
    if (!el || !el.isConnected) {
      showToast("Target control is on another panel/route — open that panel first.");
      return;
    }
    ensureUI();
    try { el.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" }); } catch (_) {}

    state.beaconTargetEl = el;
    state.beaconLabel = label || "Interact here to capture UI & logic";
    beaconEl.querySelector(".ea-beacon-pill").textContent = "👆 " + state.beaconLabel;
    beaconEl.style.display = "block";

    cancelAnimationFrame(state.beaconRaf);
    clearTimeout(state.beaconTimer);

    function trackFrame() {
      if (!state.beaconTargetEl || !state.beaconTargetEl.isConnected || beaconEl.style.display === "none") return;
      var r = state.beaconTargetEl.getBoundingClientRect();
      beaconEl.style.left = Math.max(4, r.left - 6) + "px";
      beaconEl.style.top = Math.max(4, r.top - 6) + "px";
      beaconEl.style.width = Math.max(24, r.width + 12) + "px";
      beaconEl.style.height = Math.max(24, r.height + 12) + "px";
      state.beaconRaf = requestAnimationFrame(trackFrame);
    }
    trackFrame();

    state.beaconTimer = setTimeout(hideSpotlightBeacon, 5200);
  }

  function hideSpotlightBeacon() {
    cancelAnimationFrame(state.beaconRaf);
    clearTimeout(state.beaconTimer);
    state.beaconTargetEl = null;
    if (beaconEl) beaconEl.style.display = "none";
  }

  function addOrUpdateViewSnapshot(opts) {
    var snap = NS.UiDesignAnalyzer.captureViewSnapshot(opts);
    if (!state.viewKeysSet.has(snap.viewKey)) {
      state.viewKeysSet.add(snap.viewKey);
      if (state.capturedViews.length < 24) {
        state.capturedViews.push(snap);
      }
      return snap;
    } else if (opts && opts.forceUpdate) {
      for (var i = 0; i < state.capturedViews.length; i++) {
        if (state.capturedViews[i].viewKey === snap.viewKey) {
          state.capturedViews[i] = snap;
          return snap;
        }
      }
    }
    return null;
  }

  function recomputeProtocolsAndCoverage() {
    var bridge = state.latestBridge || {};
    var cdp = state.latestCdp || {};
    var ast = state.astBundleReport || {};

    state.protocolReport = NS.ProtocolSynthesizer.synthesizeAllProtocols({
      cdpNetwork: cdp.networkEntries || [],
      bridgeNetwork: bridge.networkLog || [],
      cdpWs: cdp.wsFrames || [],
      bridgeWs: bridge.wsLog || [],
      cdpSse: cdp.sseEvents || [],
      bridgeSse: bridge.sseLog || [],
      astData: ast,
      metaFramework: bridge.metaFramework || {},
      frameworkAndStores: bridge.frameworkAndStores || {},
      indexedDb: cdp.indexedDb || [],
      authMechanisms: cdp.authMechanisms || []
    });

    var discoveredRoutes = []
      .concat((bridge.metaFramework && bridge.metaFramework.discoveredRoutes) || [])
      .concat(ast.discoveredClientRoutes || []);

    if (state.explorationMgr) {
      state.explorationMgr.scanLiveDomAndBundlesForMissions({
        discoveredRoutes: discoveredRoutes,
        recordedActionCount: state.transcriptRec ? state.transcriptRec.getActionCount() : 0,
        propertyEditsRecorded: state.transcriptRec ? state.transcriptRec.getPropertyEditsCount() : 0
      });

      var liveApis =
        (state.protocolReport.restApiEndpoints || []).filter(function (e) { return e.observedLive; }).length +
        (state.protocolReport.graphqlOperations || []).filter(function (g) { return g.callCount > 0; }).length;
      var staticApis = (state.protocolReport.restApiEndpoints || []).length - liveApis;
      var computedBlocksCount = state.capturedViews[0] && state.capturedViews[0].computedBaseline
        ? state.capturedViews[0].computedBaseline.elementStyles.length
        : 0;

      state.coverageLedger = state.explorationMgr.computeCoverageLedger({
        capturedViewsCount: state.capturedViews.length,
        computedBlocksCount: computedBlocksCount,
        scriptsAnalyzedCount: ast.scriptsAnalyzedCount || 0,
        functionsCount: (bridge.appLogic && bridge.appLogic.functions && bridge.appLogic.functions.length) || 0,
        propertyBindingsCount: (bridge.appLogic && bridge.appLogic.propertyEditorMatrix && bridge.appLogic.propertyEditorMatrix.length) || 0,
        liveApiCount: liveApis,
        staticApiCount: staticApis
      });
    }
  }

  async function persistActiveSessionToStorage() {
    var snapshot = {
      version: "2.0.0",
      sessionId: state.sessionId,
      origin: state.origin,
      startUrl: state.startUrl,
      appTitle: state.appTitle,
      targetStack: state.targetStack,
      enableCdp: state.enableCdp,
      customInstructions: state.customInstructions,
      cdpAttached: state.cdpAttached,
      designTokens: state.designTokens,
      appShell: state.appShell,
      capturedViews: state.capturedViews,
      latestBridge: state.latestBridge,
      astBundleReport: state.astBundleReport,
      protocolReport: state.protocolReport,
      microInteractions: state.microRec ? state.microRec.getReport() : state.microInteractions,
      behaviorTranscript: state.transcriptRec ? state.transcriptRec.getTranscript() : state.behaviorTranscript,
      coverageLedger: state.coverageLedger,
      prompt1UiDesign: state.prompt1UiDesign,
      prompt2CoreLogic: state.prompt2CoreLogic,
      standalonePreviewHtml: state.standalonePreviewHtml,
      prompt1Kb: state.prompt1Kb,
      prompt2Kb: state.prompt2Kb,
      summary: buildSessionSummary(),
      updatedAt: Date.now()
    };
    await storageSet({ exactAppLastSession: snapshot });
    return snapshot;
  }

  // ---------------------------------------------------------------------------
  // Start Super Live-Mode Web App Analysis
  // ---------------------------------------------------------------------------
  async function startFullAnalysis(opts) {
    opts = opts || {};
    if (opts.targetStack) state.targetStack = opts.targetStack;
    if (typeof opts.enableCdp === "boolean") state.enableCdp = opts.enableCdp;
    if (typeof opts.customInstructions === "string") state.customInstructions = opts.customInstructions;

    ensureUI();
    hideSpotlightBeacon();

    var isResume = Boolean(opts.resumeFromStorage);
    if (!isResume) {
      state.sessionId = "ea2_" + Date.now();
      state.origin = location.origin;
      state.startUrl = location.href;
      state.appTitle = document.title || location.hostname;
      state.capturedViews = [];
      state.viewKeysSet = new Set();
      state.prompt1UiDesign = "";
      state.prompt2CoreLogic = "";
      state.standalonePreviewHtml = "";
      state.prompt1Kb = 0;
      state.prompt2Kb = 0;
    }

    state.mode = "ANALYZING";
    state.minimized = false;
    state.busyMessage = "Extracting 1:1 DOM, CSS-in-JS, Computed Baseline & Tokens…";
    renderHud();
    broadcastState();

    var bridgeProbe = await requestMainBridge("quick_delta");
    if (!bridgeProbe) {
      await sendSw({ type: "INJECT_MAIN_BRIDGE" });
    }

    var cdpStart = await sendSw({ type: "CDP_START", enableCdp: state.enableCdp, origin: location.origin });
    state.cdpAttached = Boolean(cdpStart && cdpStart.attached);

    if (!state.explorationMgr) {
      state.explorationMgr = NS.ExplorationEngine.createExplorationManager();
    }

    if (!state.microRec) {
      state.microRec = NS.UiDesignAnalyzer.createMicroInteractionRecorder({
        onTransientOverlayPinned: function (pinnedView) {
          if (!state.viewKeysSet.has(pinnedView.viewKey) && state.capturedViews.length < 24) {
            state.viewKeysSet.add(pinnedView.viewKey);
            state.capturedViews.push(pinnedView);
            if (state.transcriptRec) {
              state.transcriptRec.noteExternalMilestone("📌", "Auto-pinned 1:1 UI+CSS of " + pinnedView.viewTitle);
            }
            recomputeProtocolsAndCoverage();
            renderHud();
            broadcastState();
            showToast("📌 Auto-pinned transient overlay 1:1: " + pinnedView.viewTitle);
          }
        }
      });
    }
    state.microRec.start();

    if (!state.transcriptRec) {
      state.transcriptRec = NS.ExplorationEngine.createBehaviorTranscriptRecorder({
        onUserAction: function (act) {
          if (act.elRef && state.explorationMgr) {
            state.explorationMgr.markMissionDoneByElement(act.elRef);
          }
          hideSpotlightBeacon();
          scheduleLiveViewAndDeltaRefresh();
        },
        onLiveFeedUpdate: function () {
          if (!state.busyMessage && state.mode === "ANALYZING") renderHud();
        }
      });
    }
    state.transcriptRec.start();

    // 1:1 Design Tokens, Author + CSS-in-JS Sheets, Shell Geometry & Initial View Baseline
    state.designTokens = NS.UiDesignAnalyzer.extractGlobalDesignTokens();
    state.appShell = NS.UiDesignAnalyzer.extractAppShellTopology();
    addOrUpdateViewSnapshot({ forceUpdate: true, domBudget: 56000 });

    state.busyMessage = "Analyzing Property-Editor Matrix, Stores & Multi-Chunk AST…";
    renderHud();

    var fullBridge = await requestMainBridge("full_snapshot");
    if (fullBridge) state.latestBridge = fullBridge;
    var cdpSnap = await sendSw({ type: "CDP_SNAPSHOT", origin: location.origin });
    if (cdpSnap && cdpSnap.ok) state.latestCdp = cdpSnap;

    state.astBundleReport = await NS.AstBundleAnalyzer.runFullAstAndBundleAnalysis({
      lazyChunkUrls: (fullBridge && fullBridge.metaFramework && fullBridge.metaFramework.lazyChunkUrls) || [],
      cdpParsedScripts: (cdpSnap && cdpSnap.parsedScripts) || [],
      appLogic: fullBridge && fullBridge.appLogic
    });

    recomputeProtocolsAndCoverage();
    state.busyMessage = "";
    renderHud();
    broadcastState();
    await persistActiveSessionToStorage();

    showToast("Super Live Mode Active — interact with panels/canvas/menus to capture 1:1 UI & logic!");
    return { ok: true };
  }

  var settleRefreshTimer = null;
  function scheduleLiveViewAndDeltaRefresh() {
    clearTimeout(settleRefreshTimer);
    settleRefreshTimer = setTimeout(async function () {
      if (state.mode !== "ANALYZING") return;
      syncHostParent();
      if (state.explorationMgr) state.explorationMgr.markRouteVisited(location.pathname);

      var addedView = addOrUpdateViewSnapshot({ domBudget: 48000 });
      var delta = await requestMainBridge("quick_delta");
      if (delta && state.latestBridge) {
        if (delta.frameworkAndStores) state.latestBridge.frameworkAndStores = delta.frameworkAndStores;
        if (delta.archetypes) state.latestBridge.archetypes = delta.archetypes;
        if (delta.networkLog) state.latestBridge.networkLog = delta.networkLog;
        if (delta.wsLog) state.latestBridge.wsLog = delta.wsLog;
        if (delta.sseLog) state.latestBridge.sseLog = delta.sseLog;
        if (state.transcriptRec) state.transcriptRec.attachBridgeDelta(delta);
      }
      var cdpSnap = await sendSw({ type: "CDP_SNAPSHOT", origin: location.origin });
      if (cdpSnap && cdpSnap.ok) state.latestCdp = cdpSnap;

      recomputeProtocolsAndCoverage();
      renderHud();
      broadcastState();
      if (addedView) {
        if (state.transcriptRec) {
          state.transcriptRec.noteExternalMilestone("🖼", "Captured 1:1 View #" + state.capturedViews.length + ": " + addedView.viewTitle);
        }
        persistActiveSessionToStorage();
      }
    }, 360);
  }

  window.addEventListener("__exactapp_route_changed__", function () {
    if (state.mode === "ANALYZING") scheduleLiveViewAndDeltaRefresh();
  });

  // Manual 1-Click Snapshot Current Workspace State
  async function snapshotCurrentWorkspaceManually() {
    var key = "manual::" + location.pathname + "::" + (state.capturedViews.length + 1);
    var snap = addOrUpdateViewSnapshot({
      viewKey: key,
      label: "Workspace Snapshot #" + (state.capturedViews.length + 1) + " (" + location.pathname + ")",
      domBudget: 52000,
      forceUpdate: true
    });
    var fullBridge = await requestMainBridge("full_snapshot");
    if (fullBridge) state.latestBridge = fullBridge;
    recomputeProtocolsAndCoverage();
    renderHud();
    broadcastState();
    await persistActiveSessionToStorage();
    showToast("📸 Snapshotted 1:1 DOM + Computed CSS + Property Matrix (" + (snap ? snap.viewTitle : "Updated") + ")!");
  }

  // Active Hover-Cascade Probe + Safe Tab Cycler
  async function autoProbeSafeTabsAndUi() {
    if (state.mode !== "ANALYZING") return;
    hideSpotlightBeacon();
    state.busyMessage = "Probing hover enter/exit cascades & safe workbench tabs…";
    renderHud();

    if (state.transcriptRec) state.transcriptRec.setPausedForAutomation(true);
    try {
      if (state.microRec) {
        await state.microRec.runActiveHoverProbe();
      }

      var currentlyActiveTab = document.querySelector(
        '[role="tab"][aria-selected="true"], [role="tab"][data-state="active"], [role="tablist"] .active, button[data-tab].active, .tabs button.active, .tab.active'
      );
      var safeTabs = state.explorationMgr ? state.explorationMgr.getSafeAutoTabMissions().slice(0, 7) : [];

      for (var i = 0; i < safeTabs.length; i++) {
        var m = safeTabs[i];
        if (!m.element || !m.element.isConnected) continue;
        state.busyMessage = "Probing tab (" + (i + 1) + "/" + safeTabs.length + "): " + m.title + "…";
        renderHud();
        try { m.element.click(); } catch (_) {}
        await new Promise(function (r) { setTimeout(r, 460); });
        addOrUpdateViewSnapshot({ domBudget: 46000 });
        state.explorationMgr.markMissionDoneByElement(m.element);
      }

      if (safeTabs.length > 0 && currentlyActiveTab && currentlyActiveTab.isConnected) {
        try { currentlyActiveTab.click(); } catch (_) {}
        await new Promise(function (r) { setTimeout(r, 240); });
      }

      var fullBridge = await requestMainBridge("full_snapshot");
      if (fullBridge) state.latestBridge = fullBridge;
      var cdpSnap = await sendSw({ type: "CDP_SNAPSHOT", origin: location.origin });
      if (cdpSnap && cdpSnap.ok) state.latestCdp = cdpSnap;

      recomputeProtocolsAndCoverage();
      await persistActiveSessionToStorage();
      showToast(
        safeTabs.length > 0
          ? "Probed hover cascades + captured " + safeTabs.length + " workbench tabs 1:1!"
          : "Probed hover enter/exit cascades & refreshed property/store bindings!"
      );
    } finally {
      if (state.transcriptRec) state.transcriptRec.setPausedForAutomation(false);
      state.busyMessage = "";
      renderHud();
      broadcastState();
    }
  }

  // ---------------------------------------------------------------------------
  // Component / Popover Pinpoint Picker (`Alt+Shift+P` + `I` interact toggle)
  // ---------------------------------------------------------------------------
  function startComponentPicker() {
    ensureUI();
    hideSpotlightBeacon();
    state.mode = "PICKING";
    state.interactWhilePicking = false;
    hudEl.style.display = "none";
    renderPickerTopBar();
    topBarEl.style.display = "flex";
    NS.inputGuard = pickerInputGuard;
    broadcastState();
  }

  function stopComponentPicker(resumeAnalyzing) {
    NS.inputGuard = null;
    if (hoverBoxEl) hoverBoxEl.style.display = "none";
    if (topBarEl) topBarEl.style.display = "none";
    state.hoveredPickEl = null;
    state.mode = resumeAnalyzing ? "ANALYZING" : state.prompt1UiDesign ? "COMPLETED" : "IDLE";
    if (state.mode !== "IDLE") {
      hudEl.style.display = "block";
      renderHud();
    }
    broadcastState();
  }

  function renderPickerTopBar() {
    if (!topBarEl) return;
    topBarEl.innerHTML =
      '<span style="font-weight:700;font-size:12px;">' +
      (state.interactWhilePicking
        ? "🖐 Page Interact Active — open any menu/popover/color-picker, then press <kbd style='background:#fff;color:#14171c;padding:1px 6px;border-radius:5px;'>I</kbd> to pick"
        : "🎯 Hover & click any Panel, Inspector, Popover or Canvas Stage for 1:1 Deep Clone · Press <kbd style='background:#fff;color:#14171c;padding:1px 6px;border-radius:5px;'>I</kbd> to interact") +
      "</span>" +
      '<button type="button" class="ea-tb-btn" data-act="toggle-interact">' +
      (state.interactWhilePicking ? "Back to Picking (I)" : "Use Page (I)") +
      "</button>" +
      '<button type="button" class="ea-tb-btn" data-act="cancel-pick">Done</button>';

    var btnInteract = topBarEl.querySelector('[data-act="toggle-interact"]');
    var btnCancel = topBarEl.querySelector('[data-act="cancel-pick"]');
    if (btnInteract) {
      btnInteract.onclick = function () {
        state.interactWhilePicking = !state.interactWhilePicking;
        if (state.interactWhilePicking && hoverBoxEl) hoverBoxEl.style.display = "none";
        renderPickerTopBar();
      };
    }
    if (btnCancel) {
      btnCancel.onclick = function () { stopComponentPicker(Boolean(state.sessionId)); };
    }
  }

  function pickerInputGuard(ev) {
    if (state.mode !== "PICKING") return;
    var path = typeof ev.composedPath === "function" ? ev.composedPath() : [];
    for (var i = 0; i < path.length; i++) {
      if (path[i] === hostEl) return;
    }

    if (ev.type === "keydown") {
      if (ev.key === "i" || ev.key === "I") {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        state.interactWhilePicking = !state.interactWhilePicking;
        if (state.interactWhilePicking && hoverBoxEl) hoverBoxEl.style.display = "none";
        renderPickerTopBar();
        return;
      }
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        stopComponentPicker(Boolean(state.sessionId));
        return;
      }
    }

    if (state.interactWhilePicking) return;

    if (ev.type === "mousemove" || ev.type === "pointermove") {
      var target = document.elementFromPoint(ev.clientX, ev.clientY);
      if (target && !NS.UiDesignAnalyzer.isOwnUi(target) && target !== document.documentElement && target !== document.body) {
        state.hoveredPickEl = target;
        var r = target.getBoundingClientRect();
        hoverBoxEl.style.display = "block";
        hoverBoxEl.style.left = r.left + "px";
        hoverBoxEl.style.top = r.top + "px";
        hoverBoxEl.style.width = r.width + "px";
        hoverBoxEl.style.height = r.height + "px";
        hoverBoxEl.querySelector(".ea-hover-tag").textContent =
          NS.UiDesignAnalyzer.describeEl(target) + " · " + Math.round(r.width) + "×" + Math.round(r.height);
      }
      return;
    }

    if (ev.type === "click") {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      var picked = state.hoveredPickEl;
      if (picked && picked.isConnected) {
        NS.UiDesignAnalyzer.ensureEaId(picked);
        addOrUpdateViewSnapshot({
          rootEl: picked,
          viewKey: "pinned::" + NS.UiDesignAnalyzer.describeEl(picked),
          label: "Pinned 1:1 Component: " + NS.UiDesignAnalyzer.describeEl(picked),
          isScopedComponent: true,
          domBudget: 38000,
          maxStyleNodes: 450,
          maxStyleBlocks: 280,
          forceUpdate: true
        });
        showToast("🎯 Pinned 1:1 DOM + Computed CSS of " + NS.UiDesignAnalyzer.describeEl(picked) + "!");
        if (!state.sessionId) startFullAnalysis();
        else {
          stopComponentPicker(true);
          persistActiveSessionToStorage();
        }
      }
      return;
    }

    if (/^(pointerdown|mousedown|pointerup|mouseup|pointerout|pointerleave|mouseout|mouseleave|focusout|blur)$/.test(ev.type)) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
    }
  }

  // ---------------------------------------------------------------------------
  // Compile v2.0 Dual Prompts + Standalone 1:1 Visual HTML Preview
  // ---------------------------------------------------------------------------
  async function compileDualPromptsNow() {
    ensureUI();
    hideSpotlightBeacon();
    if (!state.sessionId) await startFullAnalysis();

    state.busyMessage = "Probing hover cascades, finalizing AST & compiling v2.0 Dual Prompts…";
    renderHud();

    addOrUpdateViewSnapshot({ forceUpdate: true, domBudget: 56000 });
    state.designTokens = NS.UiDesignAnalyzer.extractGlobalDesignTokens();
    state.appShell = NS.UiDesignAnalyzer.extractAppShellTopology();

    if (state.microRec) {
      if (state.transcriptRec) state.transcriptRec.setPausedForAutomation(true);
      await state.microRec.runActiveHoverProbe();
      if (state.transcriptRec) state.transcriptRec.setPausedForAutomation(false);
    }

    var fullBridge = await requestMainBridge("full_snapshot");
    if (fullBridge) state.latestBridge = fullBridge;

    var cdpSnap = await sendSw({ type: "CDP_SNAPSHOT", origin: location.origin });
    if (cdpSnap && cdpSnap.ok) state.latestCdp = cdpSnap;

    state.astBundleReport = await NS.AstBundleAnalyzer.runFullAstAndBundleAnalysis({
      lazyChunkUrls: (fullBridge && fullBridge.metaFramework && fullBridge.metaFramework.lazyChunkUrls) || [],
      cdpParsedScripts: (cdpSnap && cdpSnap.parsedScripts) || [],
      appLogic: fullBridge && fullBridge.appLogic
    });

    state.microInteractions = state.microRec ? state.microRec.getReport() : {};
    state.behaviorTranscript = state.transcriptRec ? state.transcriptRec.getTranscript() : [];
    recomputeProtocolsAndCoverage();

    var sessionPayload = {
      targetStack: state.targetStack,
      customInstructions: state.customInstructions,
      appTitle: state.appTitle,
      startUrl: state.startUrl,
      designTokens: state.designTokens,
      appShell: state.appShell,
      capturedViews: state.capturedViews,
      microInteractions: state.microInteractions,
      latestBridge: state.latestBridge,
      astBundleReport: state.astBundleReport,
      protocolReport: state.protocolReport,
      behaviorTranscript: state.behaviorTranscript,
      coverageLedger: state.coverageLedger
    };

    var compiled = NS.DualPromptBuilder.compileBothPrompts(sessionPayload);
    state.prompt1UiDesign = compiled.prompt1UiDesign;
    state.prompt2CoreLogic = compiled.prompt2CoreLogic;
    state.prompt1Kb = compiled.prompt1Kb;
    state.prompt2Kb = compiled.prompt2Kb;
    state.standalonePreviewHtml = NS.UiDesignAnalyzer.buildStandaloneVisualPreviewHtml(sessionPayload);

    state.mode = "COMPLETED";
    state.busyMessage = "";
    renderHud();
    broadcastState();
    await persistActiveSessionToStorage();

    showToast("✦ Compiled 1:1 UI Prompt (" + state.prompt1Kb + " KB) & Logic Prompt (" + state.prompt2Kb + " KB)!");
    return { ok: true, prompt1Kb: state.prompt1Kb, prompt2Kb: state.prompt2Kb };
  }

  async function copyTextWithFallback(text, filename, toastLabel) {
    try {
      await navigator.clipboard.writeText(text);
      showToast("Copied " + toastLabel + " to clipboard!");
      return true;
    } catch (_) {
      downloadFile(filename, text, "text/markdown;charset=utf-8");
      showToast("Downloaded " + filename + "!");
      return false;
    }
  }

  function downloadFile(filename, content, mime) {
    var blob = new Blob([content], { type: mime || "text/plain;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function closeAndResetSession() {
    hideSpotlightBeacon();
    if (state.microRec) state.microRec.stop();
    if (state.transcriptRec) state.transcriptRec.stop();
    sendSw({ type: "CDP_STOP" });
    state.mode = "IDLE";
    state.sessionId = "";
    if (hudEl) hudEl.style.display = "none";
    if (topBarEl) topBarEl.style.display = "none";
    broadcastState();
  }

  // ---------------------------------------------------------------------------
  // Render v2.0 Super Live-Mode HUD
  // ---------------------------------------------------------------------------
  function renderHud() {
    ensureUI();
    if (state.mode === "IDLE" || state.mode === "PICKING") {
      hudEl.style.display = "none";
      return;
    }
    hudEl.style.display = "block";
    hudEl.className = state.minimized ? "ea-hud minimized" : "ea-hud";

    var sum = buildSessionSummary();
    var cov = state.coverageLedger || { coveragePercent: 40, pendingMissions: [], completedMissions: 0, totalMissions: 0 };

    if (state.minimized) {
      hudEl.innerHTML =
        '<div class="ea-hud-head">' +
        '<div class="ea-brand"><span class="ea-dot' + (state.mode === "COMPLETED" ? " done" : "") + '"></span>' +
        "<span>ExactApp v2 · " + sum.viewsCount + "V · " + sum.actionsCount + " Acts</span></div>" +
        '<div class="ea-head-actions"><button type="button" class="ea-icon-btn" data-act="toggle-min" title="Expand">+</button></div></div>';
      bindHudEvents();
      return;
    }

    var html = [];
    html.push(
      '<div class="ea-hud-head">' +
        '<div class="ea-brand">' +
        '<span class="ea-dot' + (state.mode === "COMPLETED" ? " done" : "") + '"></span>' +
        "<span>" + (state.mode === "COMPLETED" ? "ExactApp v2.0 · 1:1 Prompts Ready" : "ExactApp v2.0 · Super Live Mode") + "</span>" +
        "</div>" +
        '<div class="ea-head-actions">' +
        '<button type="button" class="ea-icon-btn" data-act="open-studio" title="Open Full Clone Studio">↗</button>' +
        '<button type="button" class="ea-icon-btn" data-act="toggle-min" title="Minimize">–</button>' +
        '<button type="button" class="ea-icon-btn" data-act="close-hud" title="Stop & Close">×</button>' +
        "</div></div>"
    );

    html.push(
      '<div class="ea-cov-card">' +
        '<div class="ea-cov-top">' +
        '<span class="ea-cov-title">' + escapeHtml(state.busyMessage || state.appTitle) + "</span>" +
        '<span class="ea-cov-pct">' + cov.coveragePercent + "% Ready</span>" +
        "</div>" +
        '<div class="ea-progress-track"><div class="ea-progress-fill" style="width:' + cov.coveragePercent + '%"></div></div>' +
        '<div class="ea-cov-sub">' +
        "<span>" + sum.propertyBindingsCount + " inspector bindings · " + sum.actionsCount + " live actions</span>" +
        "<span>" + cov.completedMissions + "/" + cov.totalMissions + " areas</span>" +
        "</div></div>"
    );

    html.push(
      '<div class="ea-metrics">' +
        '<div class="ea-metric"><div class="ea-metric-k">1:1 Views</div><div class="ea-metric-v">' + sum.viewsCount + "</div></div>" +
        '<div class="ea-metric"><div class="ea-metric-k">APIs / WS</div><div class="ea-metric-v">' + sum.endpointsCount + "</div></div>" +
        '<div class="ea-metric"><div class="ea-metric-k">Bundles</div><div class="ea-metric-v">' + sum.bundlesCount + "</div></div>" +
        '<div class="ea-metric"><div class="ea-metric-k">Handlers</div><div class="ea-metric-v">' + sum.functionsCount + "</div></div>" +
        "</div>"
    );

    // Super Live-Mode Flight Recorder Stream!
    var feed = state.transcriptRec ? state.transcriptRec.getLiveFeed() : [];
    html.push('<div class="ea-section-label"><span>Live Interaction &amp; Auto-Pin Stream</span><span>' + sum.actionsCount + ' recorded</span></div>');
    html.push('<div class="ea-feed">');
    if (feed.length > 0) {
      for (var f = 0; f < Math.min(feed.length, 5); f++) {
        html.push('<div class="ea-feed-item"><span class="ea-feed-icon">' + escapeHtml(feed[f].icon) + "</span><span>" + escapeHtml(feed[f].text) + "</span></div>");
      }
    } else {
      html.push('<div class="ea-feed-empty">Use the web app normally (click tabs, open menus, edit properties, drag canvas) — every UI layer &amp; state diff is captured live!</div>');
    }
    html.push("</div>");

    // Guided Missions
    var pending = cov.pendingMissions || [];
    if (pending.length > 0) {
      html.push('<div class="ea-section-label"><span>Suggested Areas to Open Next</span><span>' + pending.length + ' remaining</span></div>');
      html.push('<div class="ea-missions">');
      for (var i = 0; i < Math.min(pending.length, 5); i++) {
        var m = pending[i];
        html.push(
          '<div class="ea-mission">' +
            '<div class="ea-mission-info">' +
            '<div class="ea-mission-title"><span class="ea-mission-tag">' + escapeHtml(m.category) + "</span>" + escapeHtml(m.title) + "</div>" +
            '<div class="ea-mission-sub">' + escapeHtml(m.reason) + "</div>" +
            "</div>" +
            (m.hasLiveElement
              ? '<button type="button" class="ea-locate-btn" data-mission-id="' + escapeHtml(m.id) + '">Locate</button>'
              : m.targetUrl
              ? '<button type="button" class="ea-locate-btn" data-nav-url="' + escapeHtml(m.targetUrl) + '">Go</button>'
              : "") +
            "</div>"
        );
      }
      html.push("</div>");
    }

    html.push(
      '<div class="ea-btn-row">' +
        '<button type="button" class="ea-btn" data-act="snap-view"' + (state.busyMessage ? " disabled" : "") + '>📸 Snapshot View</button>' +
        '<button type="button" class="ea-btn" data-act="auto-probe"' + (state.busyMessage ? " disabled" : "") + '>⚡ Probe Tabs/Hover</button>' +
        '<button type="button" class="ea-btn" data-act="pick-comp"' + (state.busyMessage ? " disabled" : "") + '>🎯 Pin Layer</button>' +
        "</div>"
    );

    html.push(
      '<button type="button" class="ea-btn ea-btn-hero" data-act="compile-prompts"' + (state.busyMessage ? " disabled" : "") + ">" +
        (state.mode === "COMPLETED" ? "↻ Re-Compile Both 1:1 Master Prompts" : "✦ Compile 1:1 UI Prompt + Deep Logic Prompt") +
        "</button>"
    );

    if (state.prompt1UiDesign && state.prompt2CoreLogic) {
      html.push(
        '<div class="ea-prompt-card">' +
          '<div class="ea-prompt-head">' +
          '<span class="ea-prompt-badge p1">Prompt 1 · 1:1 Copy-to-Copy UI &amp; ExactMotion</span>' +
          '<span class="ea-prompt-kb">' + state.prompt1Kb + " KB</span>" +
          "</div>" +
          '<div class="ea-btn-row" style="margin-top:4px;">' +
          '<button type="button" class="ea-btn ea-btn-dark" data-act="copy-p1">Copy Prompt 1 (UI)</button>' +
          '<button type="button" class="ea-btn" style="flex:0 0 auto;" data-act="dl-p1">.md</button>' +
          '<button type="button" class="ea-btn" style="flex:0 0 auto;" data-act="dl-html" title="Download 1:1 Standalone HTML/CSS Visual Preview">.html</button>' +
          "</div></div>"
      );

      html.push(
        '<div class="ea-prompt-card">' +
          '<div class="ea-prompt-head">' +
          '<span class="ea-prompt-badge p2">Prompt 2 · Business, Canvas, Inspector &amp; Backend Logic</span>' +
          '<span class="ea-prompt-kb">' + state.prompt2Kb + " KB</span>" +
          "</div>" +
          '<div class="ea-btn-row" style="margin-top:4px;">' +
          '<button type="button" class="ea-btn ea-btn-green" data-act="copy-p2">Copy Prompt 2 (Logic)</button>' +
          '<button type="button" class="ea-btn" style="flex:0 0 auto;" data-act="dl-p2">.md</button>' +
          '<button type="button" class="ea-btn" style="flex:0 0 auto;" data-act="open-studio" title="Open Full Multi-Subsystem Clone Studio">Studio ↗</button>' +
          "</div></div>"
      );
    }

    hudEl.innerHTML = html.join("");
    bindHudEvents();
  }

  function bindHudEvents() {
    var btns = hudEl.querySelectorAll("button");
    for (var i = 0; i < btns.length; i++) {
      (function (btn) {
        var act = btn.getAttribute("data-act");
        var missionId = btn.getAttribute("data-mission-id");
        var navUrl = btn.getAttribute("data-nav-url");

        if (missionId) {
          btn.onclick = function () {
            var m = state.explorationMgr && state.explorationMgr.getMissionById(missionId);
            if (m && m.element) showSpotlightBeacon(m.element, m.title);
          };
          return;
        }
        if (navUrl) {
          btn.onclick = async function () {
            await persistActiveSessionToStorage();
            location.href = navUrl;
          };
          return;
        }
        if (act === "toggle-min") btn.onclick = function () { state.minimized = !state.minimized; renderHud(); };
        else if (act === "close-hud") btn.onclick = closeAndResetSession;
        else if (act === "snap-view") btn.onclick = snapshotCurrentWorkspaceManually;
        else if (act === "auto-probe") btn.onclick = autoProbeSafeTabsAndUi;
        else if (act === "pick-comp") btn.onclick = startComponentPicker;
        else if (act === "compile-prompts") btn.onclick = compileDualPromptsNow;
        else if (act === "copy-p1") btn.onclick = function () { copyTextWithFallback(state.prompt1UiDesign, "exactapp-v2-prompt-1-ui-and-motion.md", "Prompt 1 (1:1 UI & Motion)"); };
        else if (act === "dl-p1") btn.onclick = function () { downloadFile("exactapp-v2-prompt-1-ui-and-motion.md", state.prompt1UiDesign, "text/markdown;charset=utf-8"); };
        else if (act === "dl-html") btn.onclick = function () { if (state.standalonePreviewHtml) downloadFile("exactapp-v2-1to1-ui-preview.html", state.standalonePreviewHtml, "text/html;charset=utf-8"); };
        else if (act === "copy-p2") btn.onclick = function () { copyTextWithFallback(state.prompt2CoreLogic, "exactapp-v2-prompt-2-business-and-server-logic.md", "Prompt 2 (Deep Business & Server Logic)"); };
        else if (act === "dl-p2") btn.onclick = function () { downloadFile("exactapp-v2-prompt-2-business-and-server-logic.md", state.prompt2CoreLogic, "text/markdown;charset=utf-8"); };
        else if (act === "open-studio") btn.onclick = async function () { await persistActiveSessionToStorage(); sendSw({ type: "OPEN_STUDIO" }); };
      })(btns[i]);
    }
  }

  function handleIncomingAction(msg, sendResponse) {
    if (!msg || !msg.type) return false;
    if (msg.type === "PING") { sendResponse({ ok: true, version: "2.0.0" }); return false; }
    if (msg.type === "GET_STATUS") { sendResponse(Object.assign({ ok: true }, buildSessionSummary())); return false; }
    if (msg.type === "SET_PREFS") {
      if (msg.targetStack) state.targetStack = msg.targetStack;
      if (typeof msg.enableCdp === "boolean") state.enableCdp = msg.enableCdp;
      if (typeof msg.customInstructions === "string") state.customInstructions = msg.customInstructions;
      storageSet({ exactAppPrefs: { targetStack: state.targetStack, enableCdp: state.enableCdp, customInstructions: state.customInstructions } });
      sendResponse({ ok: true });
      return false;
    }
    if (msg.type === "START_FULL_ANALYSIS") {
      startFullAnalysis(msg).then(sendResponse);
      return true;
    }
    if (msg.type === "AUTO_PROBE_SAFE_TABS") {
      autoProbeSafeTabsAndUi().then(function () { sendResponse({ ok: true }); });
      return true;
    }
    if (msg.type === "START_COMPONENT_PICKER") {
      startComponentPicker();
      sendResponse({ ok: true });
      return false;
    }
    if (msg.type === "FINISH_AND_COMPILE") {
      compileDualPromptsNow().then(sendResponse);
      return true;
    }
    if (msg.type === "STOP_SESSION") {
      closeAndResetSession();
      sendResponse({ ok: true });
      return false;
    }
    return false;
  }

  if (hasChromeRuntime() && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener(function (msg, _sender, sendResponse) {
      return handleIncomingAction(msg, sendResponse);
    });
  }

  NS.Controller = {
    dispatch: function (payload, cb) {
      handleIncomingAction(payload, function (resp) { if (cb) cb(resp); });
    },
    getState: function () { return state; }
  };

  (async function bootstrapOnLoad() {
    var stored = await storageGet(["exactAppPrefs", "exactAppLastSession"]);
    if (stored.exactAppPrefs) {
      var p = stored.exactAppPrefs;
      if (p.targetStack) state.targetStack = p.targetStack;
      if (typeof p.enableCdp === "boolean") state.enableCdp = p.enableCdp;
      if (typeof p.customInstructions === "string") state.customInstructions = p.customInstructions;
    }
    var tabCheck = await sendSw({ type: "CHECK_TAB_SESSION" });
    if (tabCheck && tabCheck.active && stored.exactAppLastSession && stored.exactAppLastSession.origin === location.origin) {
      var prev = stored.exactAppLastSession;
      state.sessionId = prev.sessionId || "ea2_" + Date.now();
      state.startUrl = prev.startUrl || location.href;
      state.appTitle = prev.appTitle || document.title;
      state.capturedViews = Array.isArray(prev.capturedViews) ? prev.capturedViews : [];
      state.viewKeysSet = new Set(state.capturedViews.map(function (v) { return v.viewKey; }));
      await startFullAnalysis({ resumeFromStorage: true });
    }
  })();
})();
