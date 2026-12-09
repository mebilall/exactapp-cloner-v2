// ExactApp Cloner v2.0 — Super Live-Mode Causal Flight Recorder, Cross-Iframe Stage Observer & Workbench Explorer
//
// Upgrades Live Mode for complex editors (Webflow, Framer, Canva, Figma-like canvases, Zapier, Devin):
// 1. Tracks clicks, double-clicks, right-click context menus, pointer-drag trajectories (canvas drag,
//    resize handle drag, scrubbable number inputs!), property input/select changes (from -> to),
//    keyboard shortcuts, drag-and-drop, AND interactions inside same-origin `<iframe>` canvas stages!
// 2. Observes resulting DOM, inline `style` (crucial for canvas & property-inspector edits!), `class`,
//    `data-state`/`aria-*`, and text mutations across BOTH the main document AND same-origin `<iframe>` stages!
// 3. Attaches exact before -> after State-Store / React Fiber Hook diffs (`stateChanges`) and Network /
//    WebSocket / IPC `postMessage` effects to the exact user action that caused them.
// 4. Guides exploration across unvisited workbench drawers, inspector tabs, modals, and bundle routes.

(function () {
  var NS = (globalThis.__ExactApp = globalThis.__ExactApp || {});
  if (NS.ExplorationEngine && NS.ExplorationEngine.version === "2.0.0") return;

  var DESTRUCTIVE_LABEL_RE = /\b(logout|log\s*out|sign\s*out|delete\s*account|remove\s*workspace|destroy|cancel\s*subscription|revoke|pay\s*now|purchase)\b/i;

  function clip(s, max) {
    var str = String(s || "").replace(/\s+/g, " ").trim();
    return str.length > (max || 72) ? str.slice(0, max || 72) + "…" : str;
  }

  function isOwnUi(el) {
    return NS.UiDesignAnalyzer ? NS.UiDesignAnalyzer.isOwnUi(el) : false;
  }

  function describeEl(el) {
    return NS.UiDesignAnalyzer ? NS.UiDesignAnalyzer.describeEl(el) : "element";
  }

  function ensureEaId(el) {
    return NS.UiDesignAnalyzer ? NS.UiDesignAnalyzer.ensureEaId(el) : null;
  }

  function getControlLabel(el) {
    if (!el || el.nodeType !== 1) return "";
    var aria = el.getAttribute("aria-label") || el.getAttribute("title") || el.getAttribute("data-tooltip") || "";
    if (aria.trim()) return clip(aria, 56);
    var txt = (el.textContent || "").replace(/\s+/g, " ").trim();
    if (txt) return clip(txt, 56);
    var ph = el.getAttribute("placeholder") || el.getAttribute("name") || el.id || "";
    return clip(ph, 56);
  }

  function isVisibleInteractive(el) {
    if (!el || el.nodeType !== 1 || isOwnUi(el)) return false;
    if (el.disabled || el.getAttribute("aria-disabled") === "true") return false;
    var r = el.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return false;
    var cs;
    try { cs = getComputedStyle(el); } catch (_) { return false; }
    return cs.display !== "none" && cs.visibility !== "hidden" && cs.opacity !== "0";
  }

  // ---------------------------------------------------------------------------
  // Guided Workbench Exploration & Multi-Dimensional Coverage Ledger
  // ---------------------------------------------------------------------------
  function createExplorationManager() {
    var missions = new Map();
    var completedViewKeys = new Set();

    function upsertMission(m) {
      if (!m || !m.id) return;
      var ex = missions.get(m.id);
      if (ex) {
        if (m.element && m.element.isConnected) ex.element = m.element;
        if (m.status === "done") ex.status = "done";
        return;
      }
      if (missions.size >= 70) return;
      missions.set(m.id, m);
    }

    function scanLiveDomAndBundlesForMissions(context) {
      context = context || {};
      var currentPath = location.pathname + location.search;
      completedViewKeys.add("route:" + location.pathname);

      // 1. Workbench Tabs, Inspector Mode Switchers & Activity Rail Drawers
      var tabEls = document.querySelectorAll(
        '[role="tab"], [role="tablist"] button, [data-radix-collection-item][role="tab"], .tab-btn, .nav-tab, .tabs button, button.tab, button[data-tab]'
      );
      for (var t = 0; t < tabEls.length; t++) {
        var tab = tabEls[t];
        if (!isVisibleInteractive(tab)) continue;
        var label = getControlLabel(tab);
        if (!label || DESTRUCTIVE_LABEL_RE.test(label)) continue;
        ensureEaId(tab);
        var isSelected =
          tab.getAttribute("aria-selected") === "true" ||
          tab.getAttribute("data-state") === "active" ||
          /\b(active|is-active|selected)\b/i.test(typeof tab.className === "string" ? tab.className : "");
        var isSafeTabButton =
          (tab.tagName === "BUTTON" || tab.getAttribute("role") === "tab") &&
          !tab.hasAttribute("href") &&
          !DESTRUCTIVE_LABEL_RE.test(label);
        upsertMission({
          id: "tab:" + currentPath + ":" + label.toLowerCase(),
          category: "tab",
          priority: 1,
          safeToAutoClick: isSafeTabButton,
          title: 'Open tab "' + label + '"',
          reason: "Captures 1:1 tab DOM/CSS baseline, property controls & lazy state/API queries",
          selector: describeEl(tab),
          element: tab,
          status: isSelected ? "done" : "pending"
        });
      }

      // 2. Popovers, Modals, Drawers, Dropdowns & Inspector Sub-Editors
      var popupTriggers = document.querySelectorAll(
        '[aria-haspopup="dialog"], [aria-haspopup="menu"], [aria-haspopup="listbox"], button, [role="button"]'
      );
      var modalCount = 0;
      for (var p = 0; p < popupTriggers.length && modalCount < 18; p++) {
        var btn = popupTriggers[p];
        if (!isVisibleInteractive(btn) || btn.getAttribute("role") === "tab") continue;
        var bLabel = getControlLabel(btn);
        if (!bLabel || DESTRUCTIVE_LABEL_RE.test(bLabel)) continue;
        var hasPopup = Boolean(btn.getAttribute("aria-haspopup"));
        var looksLikeWorkbenchTrigger =
          hasPopup ||
          /\b(settings|preferences|add|elements|layers|navigator|pages|cms|assets|variables|components|interactions|animations|filter|export|import|share|publish|presets|templates|command|history|inspect)\b/i.test(
            bLabel
          );
        if (!looksLikeWorkbenchTrigger) continue;
        modalCount++;
        ensureEaId(btn);
        var isExpanded = btn.getAttribute("aria-expanded") === "true" || btn.getAttribute("data-state") === "open";
        upsertMission({
          id: "overlay:" + bLabel.toLowerCase(),
          category: "drawer/modal",
          priority: 2,
          safeToAutoClick: false,
          title: 'Open "' + bLabel + '" panel/menu',
          reason: "Auto-pins transient popover/drawer 1:1 HTML+CSS & records opening handler",
          selector: describeEl(btn),
          element: btn,
          status: isExpanded ? "done" : "pending"
        });
      }

      // 3. Property-Inspector Controls Interaction Mission (ensures property-editing formulas are recorded live!)
      var inspectorInputs = document.querySelectorAll("aside input, aside select, [class*='inspector' i] input, [class*='inspector' i] select, input[type='range'], input[type='color']");
      if (inspectorInputs.length > 0) {
        var firstInsp = inspectorInputs[0];
        if (!isOwnUi(firstInsp)) {
          ensureEaId(firstInsp);
          upsertMission({
            id: "interact:property-inspector",
            category: "property-edit",
            priority: 1,
            safeToAutoClick: false,
            title: "Edit 1–2 properties in the Inspector panel",
            reason: "Records exact Inspector Control -> Store Diff -> Canvas/Stage Style formula",
            selector: describeEl(firstInsp),
            element: firstInsp,
            status: (context.propertyEditsRecorded || 0) >= 1 ? "done" : "pending"
          });
        }
      }

      // 4. Canvas / Stage Selection, Drag or Zoom Interaction Mission
      var canvasOrStage = document.querySelector("canvas, .react-flow, iframe, [class*='canvas' i], [class*='stage' i], [contenteditable='true'], .ProseMirror, .monaco-editor");
      if (canvasOrStage && !isOwnUi(canvasOrStage)) {
        ensureEaId(canvasOrStage);
        upsertMission({
          id: "interact:stage-canvas",
          category: "canvas/stage",
          priority: 1,
          safeToAutoClick: false,
          title: "Select, drag, or zoom on the Canvas / Stage",
          reason: "Captures hit-testing, selection handles, drag delta math & undo history stack",
          selector: describeEl(canvasOrStage),
          element: canvasOrStage,
          status: (context.recordedActionCount || 0) >= 2 ? "done" : "pending"
        });
      }

      // 5. Same-Origin Sidebar / App Navigation Routes + AST-Discovered Routes
      var links = document.querySelectorAll("nav a[href], aside a[href], header a[href], [role='navigation'] a[href]");
      var linkCount = 0;
      for (var l = 0; l < links.length && linkCount < 14; l++) {
        var a = links[l];
        if (!isVisibleInteractive(a)) continue;
        var lLabel = getControlLabel(a);
        if (DESTRUCTIVE_LABEL_RE.test(lLabel || a.href)) continue;
        var urlObj;
        try { urlObj = new URL(a.href, location.href); } catch (_) { continue; }
        if (urlObj.origin !== location.origin) continue;
        if (urlObj.pathname === location.pathname && urlObj.hash === location.hash) continue;
        linkCount++;
        ensureEaId(a);
        upsertMission({
          id: "route:" + urlObj.pathname,
          category: "route",
          priority: 2,
          safeToAutoClick: false,
          title: "Visit `" + urlObj.pathname + "`" + (lLabel ? ' ("' + lLabel + '")' : ""),
          reason: "Captures route layout, server RSC/API payload & lazy JS chunk",
          selector: describeEl(a),
          targetUrl: urlObj.href,
          element: a,
          status: completedViewKeys.has("route:" + urlObj.pathname) ? "done" : "pending"
        });
      }

      (context.discoveredRoutes || []).slice(0, 14).forEach(function (rPath) {
        if (!rPath || rPath.indexOf("/api") === 0 || rPath.indexOf("[") !== -1 || rPath.indexOf(":") !== -1) return;
        if (DESTRUCTIVE_LABEL_RE.test(rPath)) return;
        upsertMission({
          id: "route:" + rPath,
          category: "bundle-route",
          priority: 3,
          safeToAutoClick: false,
          title: "Navigate to bundle route `" + rPath + "`",
          reason: "Discovered in JS router/manifest; visit if part of your target clone scope",
          targetUrl: location.origin + rPath,
          status: completedViewKeys.has("route:" + rPath) || rPath === location.pathname ? "done" : "pending"
        });
      });
    }

    function markMissionDoneByElement(el) {
      if (!el || el.nodeType !== 1) return;
      var label = getControlLabel(el).toLowerCase();
      var currentPath = location.pathname + location.search;
      missions.forEach(function (m) {
        if (m.status === "done") return;
        if (m.element && (m.element === el || m.element.contains(el) || el.contains(m.element))) m.status = "done";
        else if (label && m.id.indexOf(":" + label) !== -1) m.status = "done";
        else if (m.id === "route:" + location.pathname || m.id === "tab:" + currentPath + ":" + label) m.status = "done";
      });
    }

    function markRouteVisited(pathname) {
      completedViewKeys.add("route:" + pathname);
      var m = missions.get("route:" + pathname);
      if (m) m.status = "done";
    }

    function computeCoverageLedger(stats) {
      stats = stats || {};
      var all = Array.from(missions.values());
      var doneCount = all.filter(function (m) { return m.status === "done"; }).length;
      var pending = all
        .filter(function (m) { return m.status !== "done"; })
        .sort(function (a, b) { return a.priority - b.priority; });

      var uiScore = Math.min(28, (stats.capturedViewsCount || 1) * 9 + (stats.computedBlocksCount > 10 ? 10 : 4));
      var logicScore = Math.min(27, (stats.scriptsAnalyzedCount > 0 ? 14 : 0) + (stats.functionsCount > 0 ? 8 : 0) + (stats.propertyBindingsCount > 0 ? 5 : 2));
      var serverScore = Math.min(20, stats.liveApiCount > 0 || stats.staticApiCount > 0 ? 14 + Math.min(6, (stats.liveApiCount || 0) * 2) : 14);
      var missionRatio = all.length > 0 ? doneCount / all.length : 1;
      var explorationScore = Math.round(missionRatio * 25);

      return {
        coveragePercent: Math.min(100, uiScore + logicScore + serverScore + explorationScore),
        totalMissions: all.length,
        completedMissions: doneCount,
        pendingMissions: pending.slice(0, 14).map(function (m) {
          return {
            id: m.id,
            category: m.category,
            priority: m.priority,
            safeToAutoClick: m.safeToAutoClick,
            title: m.title,
            reason: m.reason,
            selector: m.selector,
            targetUrl: m.targetUrl,
            hasLiveElement: Boolean(m.element && m.element.isConnected)
          };
        }),
        completedList: all.filter(function (m) { return m.status === "done"; }).slice(0, 20).map(function (m) { return m.title; })
      };
    }

    return {
      scanLiveDomAndBundlesForMissions: scanLiveDomAndBundlesForMissions,
      markMissionDoneByElement: markMissionDoneByElement,
      markRouteVisited: markRouteVisited,
      computeCoverageLedger: computeCoverageLedger,
      getMissionById: function (id) { return missions.get(id) || null; },
      getSafeAutoTabMissions: function () {
        return Array.from(missions.values()).filter(function (m) {
          return m.status !== "done" && m.safeToAutoClick && m.element && m.element.isConnected;
        });
      }
    };
  }

  // ---------------------------------------------------------------------------
  // Super Live-Mode Causal Flight Recorder (Drags, Cross-Iframe Mutations & State Diffs!)
  // ---------------------------------------------------------------------------
  function createBehaviorTranscriptRecorder(callbacks) {
    callbacks = callbacks || {};
    var running = false;
    var pausedForAutomation = false;
    var t0 = 0;
    var actions = [];
    var liveFeedLog = []; // Compact human-readable feed items for the HUD!
    var currentAction = null;
    var mutObservers = [];
    var instrumentedDocs = new WeakSet();
    var valueCache = new WeakMap();
    var dragStartInfo = null;
    var propertyEditsCount = 0;

    // Observe `style` too! Essential for canvas transforms, selection boxes, and live CSS property edits!
    var OBSERVED_ATTRS = [
      "style", "class", "value", "checked", "disabled", "hidden", "open",
      "aria-expanded", "aria-selected", "aria-checked", "aria-pressed", "aria-valuenow",
      "data-state", "data-active", "data-selected", "transform", "d", "viewBox"
    ];

    function nowMs() {
      return Math.round(performance.now() - t0);
    }

    function pushLiveFeed(icon, text) {
      liveFeedLog.unshift({ icon: icon, text: clip(text, 92), atMs: nowMs() });
      if (liveFeedLog.length > 24) liveFeedLog.pop();
      if (typeof callbacks.onLiveFeedUpdate === "function") callbacks.onLiveFeedUpdate(liveFeedLog);
    }

    function isSensitiveInput(el) {
      if (!el || el.tagName !== "INPUT") return false;
      var t = (el.getAttribute("type") || "").toLowerCase();
      var ac = (el.getAttribute("autocomplete") || "").toLowerCase();
      return t === "password" || /cc-|password|one-time-code/.test(ac);
    }

    function readVal(el) {
      if (!el) return undefined;
      if (el.tagName === "INPUT") {
        var t = (el.getAttribute("type") || "text").toLowerCase();
        if (t === "checkbox" || t === "radio") return el.checked ? "checked" : "unchecked";
        if (isSensitiveInput(el)) return "<REDACTED>";
        return clip(el.value, 160);
      }
      if (el.tagName === "TEXTAREA") return clip(el.value, 220);
      if (el.tagName === "SELECT") {
        var opt = el.options[el.selectedIndex];
        return opt ? clip(opt.textContent || opt.value, 100) : "";
      }
      if (el.isContentEditable) return clip(el.textContent, 220);
      return undefined;
    }

    function pushEffect(fx, dedupeKey) {
      if (!running || pausedForAutomation || !currentAction) return;
      if (nowMs() - currentAction.atMs > 5500) return;
      if (dedupeKey) {
        for (var i = 0; i < currentAction.effects.length; i++) {
          if (currentAction.effects[i]._key === dedupeKey) {
            currentAction.effects[i].to = fx.to;
            if (fx.added) currentAction.effects[i].added = (currentAction.effects[i].added || 0) + fx.added;
            return;
          }
        }
        fx._key = dedupeKey;
      }
      if (currentAction.effects.length >= 28) return;
      fx.afterMs = nowMs() - currentAction.atMs;
      currentAction.effects.push(fx);
    }

    function makeMutationCallback(frameContextLabel) {
      return function onMutations(list) {
        if (!running || pausedForAutomation || !currentAction) return;
        for (var i = 0; i < list.length; i++) {
          var m = list[i];
          var el = m.target && m.target.nodeType === 3 ? m.target.parentElement : m.target;
          if (!el || el.nodeType !== 1 || isOwnUi(el)) continue;
          var targetRef = (frameContextLabel ? "[" + frameContextLabel + "] " : "") + describeEl(el);

          if (m.type === "characterData") {
            pushEffect(
              { kind: "text-change", target: targetRef, to: clip(el.textContent, 120) },
              "txt:" + targetRef
            );
          } else if (m.type === "childList") {
            var added = 0, removed = 0, sample = "";
            for (var a = 0; a < m.addedNodes.length; a++) {
              var nd = m.addedNodes[a];
              if (nd.nodeType === 1 && !isOwnUi(nd)) {
                added++;
                ensureEaId(nd);
                if (!sample) sample = describeEl(nd) + ' "' + clip(nd.textContent, 48) + '"';
                if (nd.tagName === "IFRAME") attachToIframeIfAccessible(nd);
              }
            }
            for (var r = 0; r < m.removedNodes.length; r++) {
              if (m.removedNodes[r].nodeType === 1) removed++;
            }
            if (added || removed) {
              pushEffect({ kind: "dom-tree", target: targetRef, added: added, removed: removed, sample: sample || undefined }, "dom:" + targetRef);
            }
          } else if (m.type === "attributes") {
            var attr = m.attributeName;
            if (attr === "data-ea-id") continue;
            var nextVal = el.getAttribute(attr);
            if (nextVal === m.oldValue) continue;
            if (attr === "style") {
              pushEffect(
                { kind: "inline-style-mutation", target: targetRef, from: clip(m.oldValue, 140), to: clip(nextVal, 180) },
                "style:" + targetRef
              );
            } else if (attr === "class") {
              var oldC = (m.oldValue || "").split(/\s+/).filter(Boolean);
              var newC = (nextVal || "").split(/\s+/).filter(Boolean);
              var addedCls = newC.filter(function (c) { return oldC.indexOf(c) === -1; });
              var remCls = oldC.filter(function (c) { return newC.indexOf(c) === -1; });
              if (addedCls.length || remCls.length) {
                pushEffect({
                  kind: "class-toggle",
                  target: targetRef,
                  addedClasses: addedCls.slice(0, 6),
                  removedClasses: remCls.slice(0, 6)
                }, "cls:" + targetRef);
              }
            } else {
              pushEffect(
                { kind: "attr-change", target: targetRef, attr: attr, from: clip(m.oldValue, 80), to: clip(nextVal, 110) },
                "attr:" + attr + ":" + targetRef
              );
            }
          }
        }
      };
    }

    function recordAction(act, feedIcon, feedSummary) {
      if (actions.length >= 240) actions.shift();
      act.step = actions.length + 1;
      act.atMs = nowMs();
      act.route = location.pathname + location.search + location.hash;
      act.effects = [];
      act.stateChanges = [];
      actions.push(act);
      currentAction = act;
      if (feedSummary) pushLiveFeed(feedIcon || "⚡", feedSummary);
      if (typeof callbacks.onUserAction === "function") callbacks.onUserAction(act);
    }

    function makeDomEventHandler(frameContextLabel) {
      return function onDomEvent(ev) {
        if (!running || pausedForAutomation || !ev.isTrusted) return;
        var path = typeof ev.composedPath === "function" ? ev.composedPath() : [];
        for (var p = 0; p < path.length; p++) {
          if (path[p] && path[p].id === "__exactapp-host") return;
        }
        var el = path[0] && path[0].nodeType === 1 ? path[0] : ev.target;
        if (el && el.nodeType === 3) el = el.parentElement;
        if (!el || el.nodeType !== 1 || isOwnUi(el)) return;

        ensureEaId(el);
        var type = ev.type;
        var prefix = frameContextLabel ? "[" + frameContextLabel + "] " : "";
        var desc = prefix + describeEl(el);
        var lbl = getControlLabel(el);

        if (type === "pointerdown") {
          dragStartInfo = { el: el, desc: desc, lbl: lbl, x: ev.clientX, y: ev.clientY, at: performance.now() };
          var initVal = readVal(el);
          if (initVal !== undefined && !valueCache.has(el)) valueCache.set(el, initVal);
          return;
        }

        if (type === "pointerup" && dragStartInfo) {
          var dx = Math.round(ev.clientX - dragStartInfo.x);
          var dy = Math.round(ev.clientY - dragStartInfo.y);
          var dist = Math.hypot(dx, dy);
          if (dist >= 12) {
            recordAction(
              {
                action: "pointer-drag",
                target: dragStartInfo.desc,
                label: dragStartInfo.lbl || undefined,
                dragVector: { startX: Math.round(dragStartInfo.x), startY: Math.round(dragStartInfo.y), endX: Math.round(ev.clientX), endY: Math.round(ev.clientY), dx: dx, dy: dy, durationMs: Math.round(performance.now() - dragStartInfo.at) },
                elRef: dragStartInfo.el
              },
              "✥",
              "Dragged " + (dragStartInfo.lbl || dragStartInfo.desc) + " (" + (dx >= 0 ? "+" : "") + dx + "px, " + (dy >= 0 ? "+" : "") + dy + "px)"
            );
          }
          dragStartInfo = null;
          return;
        }

        if (type === "click" || type === "dblclick" || type === "contextmenu") {
          var clickAct = {
            action: type,
            target: desc,
            label: lbl || undefined,
            elRef: el
          };
          if (el.tagName === "CANVAS" || el.tagName === "svg" || el.tagName === "SVG") {
            var r = el.getBoundingClientRect();
            if (r.width > 0 && r.height > 0) {
              clickAct.coordsPct = Math.round(((ev.clientX - r.left) / r.width) * 100) + "%, " + Math.round(((ev.clientY - r.top) / r.height) * 100) + "%";
            }
          }
          recordAction(clickAct, type === "contextmenu" ? "☰" : "👆", (type === "contextmenu" ? "Context menu on " : "Clicked ") + (lbl ? '"' + lbl + '"' : desc));
        } else if (type === "input" || type === "change") {
          var prevVal = valueCache.get(el);
          var nextVal = readVal(el);
          valueCache.set(el, nextVal);
          propertyEditsCount++;
          if (currentAction && (currentAction.action === "input" || currentAction.action === "property-edit") && currentAction.target === desc && nowMs() - currentAction.atMs < 1500) {
            currentAction.toValue = nextVal;
          } else {
            recordAction(
              {
                action: "property-edit",
                target: desc,
                label: lbl || undefined,
                fromValue: prevVal,
                toValue: nextVal,
                elRef: el
              },
              "✎",
              "Edited " + (lbl || desc) + " -> " + nextVal
            );
          }
        } else if (type === "keydown") {
          if (/^(Shift|Control|Alt|Meta|CapsLock)$/.test(ev.key)) return;
          var hasMod = ev.ctrlKey || ev.metaKey || ev.altKey;
          if (!hasMod && ev.key.length === 1 && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
          var combo =
            (ev.ctrlKey ? "Ctrl+" : "") +
            (ev.metaKey ? "Meta+" : "") +
            (ev.altKey ? "Alt+" : "") +
            (ev.shiftKey && ev.key.length > 1 ? "Shift+" : "") +
            (ev.key === " " ? "Space" : ev.key);
          recordAction(
            {
              action: "shortcut/key",
              key: isSensitiveInput(el) ? "<REDACTED>" : combo,
              target: desc,
              elRef: el
            },
            "⌨",
            "Shortcut " + combo
          );
        } else if (type === "submit" || type === "drop") {
          recordAction({ action: type, target: desc, elRef: el }, "📥", type.toUpperCase() + " on " + desc);
        }
      };
    }

    var EV_LIST = ["pointerdown", "pointerup", "click", "dblclick", "contextmenu", "input", "change", "keydown", "submit", "drop"];

    function attachToDocument(docRef, frameContextLabel) {
      if (!docRef || instrumentedDocs.has(docRef)) return;
      instrumentedDocs.add(docRef);
      var handler = makeDomEventHandler(frameContextLabel);
      EV_LIST.forEach(function (evName) {
        docRef.addEventListener(evName, handler, true);
      });
      var obs = new MutationObserver(makeMutationCallback(frameContextLabel));
      if (docRef.documentElement) {
        obs.observe(docRef.documentElement, {
          subtree: true,
          childList: true,
          characterData: true,
          attributes: true,
          attributeOldValue: true,
          attributeFilter: OBSERVED_ATTRS
        });
      }
      mutObservers.push({ doc: docRef, handler: handler, obs: obs });
    }

    function attachToIframeIfAccessible(ifr) {
      try {
        if (ifr && ifr.contentDocument) {
          attachToDocument(ifr.contentDocument, "StageIframe");
          ifr.addEventListener("load", function () {
            try {
              if (ifr.contentDocument) attachToDocument(ifr.contentDocument, "StageIframe");
            } catch (_) {}
          });
        }
      } catch (_) {}
    }

    function start() {
      if (running) return;
      running = true;
      t0 = performance.now();
      attachToDocument(document, "");
      var iframes = document.querySelectorAll("iframe");
      for (var i = 0; i < iframes.length; i++) attachToIframeIfAccessible(iframes[i]);
    }

    function stop() {
      if (!running) return;
      running = false;
      mutObservers.forEach(function (item) {
        try {
          item.obs.disconnect();
          EV_LIST.forEach(function (evName) {
            item.doc.removeEventListener(evName, item.handler, true);
          });
        } catch (_) {}
      });
      mutObservers = [];
      instrumentedDocs = new WeakSet();
    }

    function attachBridgeDelta(delta) {
      if (!delta || !currentAction) return;
      if (Array.isArray(delta.stateDiffs) && delta.stateDiffs.length > 0) {
        currentAction.stateChanges = (currentAction.stateChanges || []).concat(delta.stateDiffs).slice(0, 24);
        var firstDiff = delta.stateDiffs[0];
        pushLiveFeed("🧠", "State diff: " + firstDiff.statePath + " -> " + firstDiff.to);
      }
      if (Array.isArray(delta.effects)) {
        delta.effects.forEach(function (fx) {
          if (currentAction.effects.length < 28) {
            var copy = Object.assign({}, fx);
            delete copy.t;
            currentAction.effects.push(copy);
          }
          if (fx.kind === "network") {
            pushLiveFeed("🌐", fx.method + " " + fx.url + " (" + fx.status + ")");
          }
        });
      }
    }

    function noteExternalMilestone(icon, msg) {
      pushLiveFeed(icon, msg);
    }

    function getTranscript() {
      return actions.map(function (a) {
        var cleanEffects = (a.effects || []).map(function (e) {
          var c = Object.assign({}, e);
          delete c._key;
          return c;
        });
        return {
          step: a.step,
          atMs: a.atMs,
          route: a.route,
          action: a.action,
          target: a.target,
          label: a.label,
          key: a.key,
          fromValue: a.fromValue,
          toValue: a.toValue,
          dragVector: a.dragVector,
          coordsPct: a.coordsPct,
          stateStoreDiffs: a.stateChanges && a.stateChanges.length ? a.stateChanges : undefined,
          observedDomAndNetworkEffects: cleanEffects
        };
      });
    }

    return {
      start: start,
      stop: stop,
      setPausedForAutomation: function (flag) { pausedForAutomation = Boolean(flag); },
      attachBridgeDelta: attachBridgeDelta,
      noteExternalMilestone: noteExternalMilestone,
      getActionCount: function () { return actions.length; },
      getPropertyEditsCount: function () { return propertyEditsCount; },
      getLiveFeed: function () { return liveFeedLog.slice(0, 8); },
      getTranscript: getTranscript
    };
  }

  NS.ExplorationEngine = {
    version: "2.0.0",
    createExplorationManager: createExplorationManager,
    createBehaviorTranscriptRecorder: createBehaviorTranscriptRecorder
  };
})();
