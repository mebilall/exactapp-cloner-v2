// ExactApp Cloner v2.0 — Full-Tab Multi-Subsystem Clone Studio Controller

(function () {
  var currentSession = null;
  var currentSlices = null;

  var tabs = document.querySelectorAll(".tab");
  var panels = {
    prompts: document.getElementById("panel-prompts"),
    ui: document.getElementById("panel-ui"),
    editor: document.getElementById("panel-editor"),
    server: document.getElementById("panel-server")
  };

  Array.prototype.forEach.call(tabs, function (btn) {
    btn.onclick = function () {
      var key = btn.getAttribute("data-tab");
      Array.prototype.forEach.call(tabs, function (t) {
        t.className = t === btn ? "tab active" : "tab";
      });
      Object.keys(panels).forEach(function (k) {
        panels[k].hidden = k !== key;
      });
    };
  });

  function esc(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function prettyJson(obj) {
    try { return JSON.stringify(obj, null, 2) || "{}"; } catch (_) { return "{}"; }
  }

  function downloadBlob(filename, content, mime) {
    var blob = new Blob([content], { type: mime || "text/markdown;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  async function copyWithFlash(btn, text, origLabel) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = "Copied!";
      setTimeout(function () { btn.textContent = origLabel; }, 1400);
    } catch (_) {
      downloadBlob("exactapp-slice.md", text, "text/markdown;charset=utf-8");
    }
  }

  function renderSession(sess) {
    currentSession = sess;
    if (!sess) return;

    if (globalThis.__ExactApp && globalThis.__ExactApp.DualPromptBuilder) {
      currentSlices = globalThis.__ExactApp.DualPromptBuilder.compileSubsystemSlices(sess);
    }

    document.getElementById("app-title").textContent = (sess.appTitle || "Captured Web Application") + " — Clone Studio v2.0";
    document.getElementById("app-meta").textContent =
      (sess.startUrl || "") +
      " · " +
      (sess.cdpAttached ? "CDP Deep Engine + Super Live Mode + Acorn AST" : "MAIN-World Bridge + Super Live Mode + Acorn AST") +
      (sess.updatedAt ? " · Updated " + new Date(sess.updatedAt).toLocaleTimeString() : "");

    var cov = (sess.coverageLedger && sess.coverageLedger.coveragePercent) || 0;
    document.getElementById("cov-pill").textContent = cov + "% Ready";

    var proto = sess.protocolReport || {};
    var ast = sess.astBundleReport || {};
    var bridge = sess.latestBridge || {};
    var views = sess.capturedViews || [];
    var appLogic = bridge.appLogic || {};
    var propMatrix = appLogic.propertyEditorMatrix || [];

    var apiCount =
      ((proto.restApiEndpoints && proto.restApiEndpoints.length) || 0) +
      ((proto.graphqlOperations && proto.graphqlOperations.length) || 0) +
      ((proto.nextjsServerActionsAndRsc && proto.nextjsServerActionsAndRsc.length) || 0) +
      ((proto.trpcProcedures && proto.trpcProcedures.length) || 0) +
      ((proto.webSocketProtocols && proto.webSocketProtocols.length) || 0) +
      ((proto.sseStreamProtocols && proto.sseStreamProtocols.length) || 0);
    var dbCount = (proto.inferredDatabaseSchema && proto.inferredDatabaseSchema.length) || 0;
    var fnCount = (appLogic.functions && appLogic.functions.length) || 0;
    var algoCount = (ast.extractedDomainAlgorithms && ast.extractedDomainAlgorithms.length) || 0;
    var liveStepsCount = (sess.behaviorTranscript && sess.behaviorTranscript.length) || 0;

    document.getElementById("k-views").textContent = String(views.length);
    document.getElementById("k-props").textContent = String(propMatrix.length);
    document.getElementById("k-apis").textContent = String(apiCount);
    document.getElementById("k-db").textContent = String(dbCount);
    document.getElementById("k-bundles").textContent = (ast.scriptsAnalyzedCount || 0) + " / " + algoCount;
    document.getElementById("k-logic").textContent = fnCount + " / " + liveStepsCount;

    document.getElementById("p1-textarea").value = sess.prompt1UiDesign || "";
    document.getElementById("p2-textarea").value = sess.prompt2CoreLogic || "";
    document.getElementById("s-p1-kb").textContent = (sess.prompt1Kb || 0) + " KB";
    document.getElementById("s-p2-kb").textContent = (sess.prompt2Kb || 0) + " KB";

    // Tab 2: 1:1 UI, Computed CSS Baselines & Auto-Pinned Popovers
    var tokens = sess.designTokens || {};
    var colors = ((tokens.colorPalette && tokens.colorPalette.surfacesAndBackgrounds) || []).concat((tokens.colorPalette && tokens.colorPalette.typographyAndIcons) || []);
    var swatchesHtml = colors.map(function (c) {
      return '<span class="swatch"><span class="swatch-dot" style="background:' + esc(c.value) + '"></span>' + esc(c.value) + " (" + c.usageCount + ")</span>";
    }).join("");

    var viewsHtml = views.map(function (v, idx) {
      var cbCount = (v.computedBaseline && v.computedBaseline.elementStyles && v.computedBaseline.elementStyles.length) || 0;
      return (
        '<div class="glass-card insp-block">' +
        "<h3>Block #" + (idx + 1) + ": " + esc(v.viewTitle) + " <span class='mono-tag'>(" + cbCount + " deduplicated CSS rules · " + Math.round(((v.domExactHtml || "").length) / 1024) + " KB HTML)</span></h3>" +
        (v.revealMetadata ? '<div class="pre-box" style="margin-bottom:8px;max-height:140px;">' + esc(prettyJson(v.revealMetadata)) + "</div>" : "") +
        '<div class="pre-box">' + esc(v.domExactHtml || "") + "</div>" +
        "</div>"
      );
    }).join("");

    document.getElementById("ui-inspector-content").innerHTML =
      '<div class="glass-card insp-block"><h3>Extracted Color Swatches</h3><div class="swatch-grid">' + (swatchesHtml || "No colors sampled yet.") + "</div></div>" +
      '<div class="glass-card insp-block"><h3>Master Workbench Shell Geometry</h3><div class="pre-box">' + esc(prettyJson(sess.appShell)) + "</div></div>" +
      '<div class="glass-card insp-block"><h3>ExactMotion Hover Cascades, WAAPI &amp; Popover Reveals</h3><div class="pre-box">' + esc(prettyJson(sess.microInteractions)) + "</div></div>" +
      viewsHtml;

    // Tab 3: Inspector Matrix, Canvas Mechanics, AST Domain Algorithms & Super Live-Mode State Diffs
    document.getElementById("editor-inspector-content").innerHTML =
      '<div class="glass-card insp-block"><h3>Property-Editing &amp; Inspector Control Binding Matrix (' + propMatrix.length + ' controls)</h3><div class="pre-box">' + esc(prettyJson(propMatrix)) + "</div></div>" +
      '<div class="glass-card insp-block"><h3>Canvas Camera, Selection Handles, Layer Tree &amp; Iframe/Worker/DragDrop Protocols</h3><div class="pre-box">' + esc(prettyJson(bridge.archetypes || {})) + "</div></div>" +
      '<div class="glass-card insp-block"><h3>Super Live-Mode Causal Flight Transcript (User Action -> State-Store Diff -> Stage Mutation)</h3><div class="pre-box">' + esc(prettyJson(sess.behaviorTranscript || [])) + "</div></div>" +
      '<div class="glass-card insp-block"><h3>External State Stores (Zustand / Redux / Query / Pinia) &amp; Custom Reducers</h3><div class="pre-box">' + esc(prettyJson(bridge.frameworkAndStores || {})) + "</div></div>" +
      '<div class="glass-card insp-block"><h3>Acorn AST Extracted Domain Algorithms &amp; Closure Slices</h3><div class="pre-box">' + esc(prettyJson({ extractedDomainAlgorithms: ast.extractedDomainAlgorithms, slicedClosures: ast.slicedClosures, unpackedBusinessModules: ast.unpackedBusinessModules })) + "</div></div>";

    // Tab 4: Backend APIs, Realtime & DB Schema
    document.getElementById("server-inspector-content").innerHTML =
      '<div class="glass-card insp-block"><h3>Inferred Backend Database Tables &amp; Foreign-Key Relations</h3><div class="pre-box">' + esc(prettyJson(proto.inferredDatabaseSchema || [])) + "</div></div>" +
      '<div class="glass-card insp-block"><h3>REST / HTTP Endpoints (Live Observed + Static AST Discovered)</h3><div class="pre-box">' + esc(prettyJson(proto.restApiEndpoints || [])) + "</div></div>" +
      '<div class="glass-card insp-block"><h3>GraphQL Operations &amp; Reconstructed SDL</h3><div class="pre-box">' + esc((proto.reconstructedGraphqlSdl ? proto.reconstructedGraphqlSdl + "\n\n" : "") + prettyJson(proto.graphqlOperations || [])) + "</div></div>" +
      '<div class="glass-card insp-block"><h3>Next.js Server Actions / RSC, tRPC &amp; WebSocket / SSE Protocols</h3><div class="pre-box">' +
      esc(prettyJson({
        authAndSecurityModel: proto.authAndSecurityModel,
        nextjsServerActionsAndRsc: proto.nextjsServerActionsAndRsc,
        trpcProcedures: proto.trpcProcedures,
        webSocketProtocols: proto.webSocketProtocols,
        sseStreamProtocols: proto.sseStreamProtocols
      })) +
      "</div></div>";
  }

  document.getElementById("btn-p1-copy").onclick = function () { copyWithFlash(this, currentSession && currentSession.prompt1UiDesign, "Copy Prompt 1"); };
  document.getElementById("btn-top-copy-p1").onclick = function () { copyWithFlash(this, currentSession && currentSession.prompt1UiDesign, "Copy Prompt 1 (1:1 UI & Motion)"); };
  document.getElementById("btn-p1-dl").onclick = function () {
    if (currentSession && currentSession.prompt1UiDesign) downloadBlob("exactapp-v2-prompt-1-ui-and-motion.md", currentSession.prompt1UiDesign);
  };

  document.getElementById("btn-p2-copy").onclick = function () { copyWithFlash(this, currentSession && currentSession.prompt2CoreLogic, "Copy Prompt 2"); };
  document.getElementById("btn-top-copy-p2").onclick = function () { copyWithFlash(this, currentSession && currentSession.prompt2CoreLogic, "Copy Prompt 2 (Business & Server Logic)"); };
  document.getElementById("btn-p2-dl").onclick = function () {
    if (currentSession && currentSession.prompt2CoreLogic) downloadBlob("exactapp-v2-prompt-2-business-and-server-logic.md", currentSession.prompt2CoreLogic);
  };

  document.getElementById("btn-dl-preview-html").onclick = function () {
    if (currentSession && currentSession.standalonePreviewHtml) {
      downloadBlob("exactapp-v2-1to1-ui-preview.html", currentSession.standalonePreviewHtml, "text/html;charset=utf-8");
    }
  };

  document.getElementById("btn-export-json").onclick = function () {
    if (currentSession) downloadBlob("exactapp-v2-evidence-bundle.json", prettyJson(currentSession), "application/json;charset=utf-8");
  };

  // Massive App Subsystem Slicer Buttons
  document.getElementById("slice-1a").onclick = function () { copyWithFlash(this, currentSlices && currentSlices.uiShellAndTokens, "Copy 1A: Shell & CSS Tokens"); };
  document.getElementById("slice-1b").onclick = function () { copyWithFlash(this, currentSlices && currentSlices.uiViewsAndMotion, "Copy 1B: 1:1 Views, Popovers & Motion"); };
  document.getElementById("slice-2a").onclick = function () { copyWithFlash(this, currentSlices && currentSlices.editorAndCanvasEngine, "Copy 2A: Inspector & Canvas Engine"); };
  document.getElementById("slice-2b").onclick = function () { copyWithFlash(this, currentSlices && currentSlices.storesAndBusinessLogic, "Copy 2B: Stores, Handlers & AST Algos"); };
  document.getElementById("slice-2c").onclick = function () { copyWithFlash(this, currentSlices && currentSlices.backendAndLiveTests, "Copy 2C: Backend, DB & Live Tests"); };

  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(["exactAppLastSession"], function (res) {
      if (res && res.exactAppLastSession) renderSession(res.exactAppLastSession);
    });
    chrome.storage.onChanged.addListener(function (changes) {
      if (changes.exactAppLastSession && changes.exactAppLastSession.newValue) {
        renderSession(changes.exactAppLastSession.newValue);
      }
    });
  }
})();
