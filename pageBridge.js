// ExactApp Cloner v2.0 — MAIN-World Deep App, Property-Inspector, Canvas/Scene & Super Live-Mode State-Diff Engine
// Runs in world: "MAIN" at document_start (with safe idempotent upgrade if injected into an already-open tab)

(function () {
  if (window.__ExactAppPageBridgeV2Installed) return;
  window.__ExactAppPageBridgeV2Installed = true;

  var REGISTRY = (window.__ExactAppMainRegistry = window.__ExactAppMainRegistry || {
    installedAt: Date.now(),
    elementListeners: new WeakMap(),
    logicListeners: new WeakMap(),
    globalListeners: [],
    keyboardShortcuts: [],
    rafCallbacks: new Map(),
    webglContexts: new WeakMap(),
    canvas2dProfiles: new WeakMap(),
    canvasList: new Set(),
    networkLog: [],
    wsLog: [],
    sseLog: [],
    storageOps: [],
    navigationLog: [],
    boundTargets: new WeakMap()
  });

  // v2.0 Extended Registries for Webflow/Framer/Canva/Zapier/Devin-scale internal logic
  REGISTRY.ipcMessages = REGISTRY.ipcMessages || []; // window.postMessage, iframe <-> editor, Worker.postMessage, BroadcastChannel
  REGISTRY.customEvents = REGISTRY.customEvents || []; // Internal app event-bus CustomEvents
  REGISTRY.dragDropSchemas = REGISTRY.dragDropSchemas || []; // DataTransfer MIME formats & payloads
  REGISTRY.clipboardSchemas = REGISTRY.clipboardSchemas || []; // Custom copy/paste serialization formats

  var LIVE_SESSION = {
    enabled: true,
    effectsQueue: [],
    lastFullStateMap: null // path -> serialized value for exact before->after Live-Mode state diffing!
  };

  var SENSITIVE_KEY_RE = /(password|passwd|secret|private_?key|access_?token|refresh_?token|api_?key|client_?secret|credit_?card|cvv|ssn)/i;

  var ALL_TRACKED_EVENTS = new Set([
    "click", "dblclick", "auxclick", "contextmenu", "input", "beforeinput", "change",
    "keydown", "keyup", "keypress", "submit", "reset", "focus", "blur", "focusin", "focusout",
    "paste", "copy", "cut", "drop", "dragstart", "dragend", "dragover", "dragenter", "dragleave",
    "pointerdown", "pointermove", "pointerup", "pointerenter", "pointerleave",
    "mousedown", "mousemove", "mouseup", "mouseenter", "mouseleave",
    "wheel", "mousewheel", "scroll", "scrollend",
    "touchstart", "touchmove", "touchend", "resize", "select", "compositionend", "toggle",
    "transitionend", "animationend"
  ]);

  function clip(val, max) {
    var s = val === null || val === undefined ? "" : String(val);
    return s.length > (max || 420) ? s.slice(0, max || 420) + "…" : s;
  }

  function scrubSecrets(str, max) {
    if (!str || typeof str !== "string") return "";
    var s = str.length > (max || 9000) ? str.slice(0, max || 9000) : str;
    return s
      .replace(/Bearer\s+eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "Bearer <REDACTED_JWT>")
      .replace(/\b(eyJ[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{12,})\b/g, "<REDACTED_JWT>")
      .replace(/\b(sk-[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{20,})\b/g, "<REDACTED_SECRET>");
  }

  function unwrapBound(fn) {
    var cur = fn;
    var guard = 0;
    while (typeof cur === "function" && REGISTRY.boundTargets.has(cur) && guard++ < 6) {
      cur = REGISTRY.boundTargets.get(cur);
    }
    return cur;
  }

  function rawFnSource(fn, maxLen) {
    var target = unwrapBound(fn);
    if (typeof target !== "function") return null;
    try {
      var raw = Function.prototype.toString.call(target);
      if (!raw || raw.indexOf("[native code]") !== -1) return null;
      if (
        raw.length < 16 ||
        /dispatchDiscreteEvent|dispatchContinuousEvent|invokeGuardedCallback|batchedUpdates|__exactapp|__ExactApp/i.test(raw)
      ) {
        return null;
      }
      var trimmed = raw.trim();
      var needle = trimmed.slice(0, Math.min(trimmed.length, 160));
      var limit = maxLen || 8000;
      var src = trimmed.length > limit ? trimmed.slice(0, limit) + "\n/* ...truncated (" + trimmed.length + " chars)... */" : trimmed;
      return { src: src, needle: needle, length: trimmed.length, name: target.displayName || target.name || "" };
    } catch (_) {
      return null;
    }
  }

  function cleanFnSource(fn, maxLen) {
    var info = rawFnSource(fn, maxLen || 1100);
    if (!info) return null;
    return info.src.replace(/\r\n/g, "\n").replace(/[ \t]+/g, " ").trim();
  }

  function pushEffect(fx) {
    fx.t = Math.round(performance.now());
    if (LIVE_SESSION.effectsQueue.length >= 500) LIVE_SESSION.effectsQueue.shift();
    LIVE_SESSION.effectsQueue.push(fx);
  }

  // 1. Preserve Function.prototype.bind targets
  try {
    var origBind = Function.prototype.bind;
    if (!origBind.__eaPatched) {
      var patchedBind = function bind() {
        var bound = origBind.apply(this, arguments);
        try {
          if (typeof this === "function") REGISTRY.boundTargets.set(bound, this);
        } catch (_) {}
        return bound;
      };
      patchedBind.__eaPatched = true;
      Object.defineProperty(Function.prototype, "bind", {
        value: patchedBind,
        writable: true,
        configurable: true,
        enumerable: false
      });
    }
  } catch (_) {}

  // 2. Intercept addEventListener & removeEventListener
  var origAddEvent = EventTarget.prototype.addEventListener;
  var origRemoveEvent = EventTarget.prototype.removeEventListener;

  function extractShortcutsFromFn(src, targetName) {
    if (!src) return;
    var keys = [];
    var patterns = [
      /(?:key|code)\s*===\s*['"]([^'"]{1,28})['"]/g,
      /case\s+['"](Escape|Enter|Backspace|Delete|Tab|Space|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|[a-zA-Z0-9/?[\]\\+\-=_kKzZyYsScCvVxXdDgGfFrR])['"]\s*:/g,
      /(?:isHotkey|hotkeys?|mousetrap\.bind|tinykeys)\s*\(\s*['"]([^'"]+)['"]/gi
    ];
    for (var p = 0; p < patterns.length; p++) {
      var m;
      while ((m = patterns[p].exec(src)) && keys.length < 24) {
        if (keys.indexOf(m[1]) === -1) keys.push(m[1]);
      }
    }
    var usesMod = /metaKey|ctrlKey|shiftKey|altKey/.test(src);
    if ((keys.length > 0 || usesMod) && REGISTRY.keyboardShortcuts.length < 65) {
      if (!REGISTRY.keyboardShortcuts.some(function (k) { return k.fnSrc === src; })) {
        REGISTRY.keyboardShortcuts.push({
          target: targetName,
          modifiersChecked: usesMod,
          detectedKeys: keys,
          fnSrc: clip(src, 1800)
        });
      }
    }
  }

  try {
    if (!origAddEvent.__eaPatched) {
      var patchedAdd = function (type, listener, options) {
        try {
          var tStr = String(type || "");
          if (ALL_TRACKED_EVENTS.has(tStr)) {
            var fn =
              typeof listener === "function"
                ? listener
                : listener && typeof listener.handleEvent === "function"
                ? listener.handleEvent
                : null;
            if (fn && this && (typeof this === "object" || typeof this === "function")) {
              var capture = typeof options === "boolean" ? options : Boolean(options && options.capture);
              var passive = typeof options === "object" && options ? Boolean(options.passive) : false;

              var lArr = REGISTRY.logicListeners.get(this);
              if (!lArr) {
                lArr = [];
                REGISTRY.logicListeners.set(this, lArr);
              }
              if (lArr.length < 80) {
                lArr.push({ type: tStr, fn: fn, listener: listener, capture: capture, passive: passive });
              }

              var src = cleanFnSource(fn, 1300);
              if (src) {
                if (this === window || this === document || this === document.documentElement || this === document.body) {
                  var tName = this === window ? "window" : this === document ? "document" : this.tagName.toLowerCase();
                  if (tStr === "keydown" || tStr === "keyup" || tStr === "keypress") {
                    extractShortcutsFromFn(src, tName);
                  }
                  if (REGISTRY.globalListeners.length < 110 && !REGISTRY.globalListeners.some(function (g) { return g.type === tStr && g.fnSrc === src; })) {
                    REGISTRY.globalListeners.push({ target: tName, type: tStr, capture: capture, passive: passive, fnSrc: src });
                  }
                } else if (this.nodeType === 1) {
                  var eArr = REGISTRY.elementListeners.get(this);
                  if (!eArr) {
                    eArr = [];
                    REGISTRY.elementListeners.set(this, eArr);
                  }
                  if (eArr.length < 28 && !eArr.some(function (e) { return e.type === tStr && e.fnSrc === src; })) {
                    eArr.push({ type: tStr, capture: capture, passive: passive, fnSrc: src });
                  }
                }
              }
            }
          }
        } catch (_) {}
        return origAddEvent.apply(this, arguments);
      };
      patchedAdd.__eaPatched = true;
      EventTarget.prototype.addEventListener = patchedAdd;

      EventTarget.prototype.removeEventListener = function (type, listener) {
        try {
          var arr = REGISTRY.logicListeners.get(this);
          if (arr) {
            for (var i = arr.length - 1; i >= 0; i--) {
              if (arr[i].listener === listener && arr[i].type === String(type)) arr.splice(i, 1);
            }
          }
        } catch (_) {}
        return origRemoveEvent.apply(this, arguments);
      };
    }
  } catch (_) {}

  // 3. Intercept Iframe / Worker / BroadcastChannel / DragDrop / Clipboard / CustomEvent Protocols!
  // (Crucial for Webflow Designer, Framer, Canva, Figma-like Canvas & Multi-Worker Editors!)
  try {
    origAddEvent.call(window, "message", function (ev) {
      try {
        var d = ev && ev.data;
        if (!d) return;
        if (typeof d === "object" && (d.source && String(d.source).indexOf("react-devtools") !== -1)) return;
        if (typeof d === "string" && d.indexOf("__exact") !== -1) return;
        var preview = typeof d === "string" ? clip(d, 600) : clip(JSON.stringify(d), 600);
        if (REGISTRY.ipcMessages.length < 120) {
          REGISTRY.ipcMessages.push({
            channel: "window.postMessage",
            origin: ev.origin || "",
            payloadPreview: scrubSecrets(preview, 600)
          });
        }
        pushEffect({ kind: "ipc-postMessage", channel: "window", payload: scrubSecrets(preview, 360) });
      } catch (_) {}
    });

    if (typeof window.Worker === "function" && !window.Worker.__eaPatched) {
      var OrigWorker = window.Worker;
      var PatchedWorker = function (scriptURL, options) {
        var wk = arguments.length > 1 ? new OrigWorker(scriptURL, options) : new OrigWorker(scriptURL);
        try {
          var wUrl = String(scriptURL || "worker");
          var origWPost = wk.postMessage;
          wk.postMessage = function (msg) {
            try {
              var p = typeof msg === "string" ? clip(msg, 500) : clip(JSON.stringify(msg), 500);
              if (REGISTRY.ipcMessages.length < 120) {
                REGISTRY.ipcMessages.push({ channel: "Worker.postMessage -> " + wUrl, payloadPreview: scrubSecrets(p, 500) });
              }
            } catch (_) {}
            return origWPost.apply(this, arguments);
          };
          origAddEvent.call(wk, "message", function (ev) {
            try {
              var p = typeof ev.data === "string" ? clip(ev.data, 500) : clip(JSON.stringify(ev.data), 500);
              if (REGISTRY.ipcMessages.length < 120) {
                REGISTRY.ipcMessages.push({ channel: "Worker.onmessage <- " + wUrl, payloadPreview: scrubSecrets(p, 500) });
              }
            } catch (_) {}
          });
        } catch (_) {}
        return wk;
      };
      PatchedWorker.prototype = OrigWorker.prototype;
      PatchedWorker.__eaPatched = true;
      Object.setPrototypeOf(PatchedWorker, OrigWorker);
      window.Worker = PatchedWorker;
    }

    // Drag-and-Drop (Element Palette -> Canvas Stage) & Custom Clipboard (Copy/Paste Nodes)
    ["dragstart", "drop"].forEach(function (evName) {
      origAddEvent.call(
        document,
        evName,
        function (ev) {
          try {
            var dt = ev.dataTransfer;
            if (!dt || !dt.types || !dt.types.length) return;
            var types = Array.from(dt.types);
            var samples = {};
            if (evName === "drop") {
              types.slice(0, 5).forEach(function (t) {
                try {
                  var val = dt.getData(t);
                  if (val) samples[t] = clip(val, 400);
                } catch (_) {}
              });
            }
            if (REGISTRY.dragDropSchemas.length < 40) {
              REGISTRY.dragDropSchemas.push({
                event: evName,
                target: getSelector(ev.target),
                mimeTypes: types,
                payloadSamples: Object.keys(samples).length ? samples : undefined
              });
            }
            pushEffect({ kind: "drag-drop", event: evName, target: getSelector(ev.target), mimeTypes: types, samples: samples });
          } catch (_) {}
        },
        true
      );
    });

    ["copy", "paste"].forEach(function (evName) {
      origAddEvent.call(
        document,
        evName,
        function (ev) {
          try {
            var cd = ev.clipboardData;
            if (!cd || !cd.types || !cd.types.length) return;
            var types = Array.from(cd.types);
            var customTypes = types.filter(function (t) { return t !== "text/plain" && t !== "text/html"; });
            if (REGISTRY.clipboardSchemas.length < 30) {
              REGISTRY.clipboardSchemas.push({
                event: evName,
                mimeTypes: types,
                customAppFormats: customTypes
              });
            }
          } catch (_) {}
        },
        true
      );
    });
  } catch (_) {}

  // 4. Intercept fetch, XMLHttpRequest, WebSocket, EventSource, History & Storage
  function recordNetworkEntry(entry) {
    if (!entry || !entry.url) return;
    if (/\.(?:png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|eot|css|m?js|cjs|map|svg)(?:\?|$)/i.test(entry.url)) return;
    if (REGISTRY.networkLog.length >= 320) REGISTRY.networkLog.shift();
    REGISTRY.networkLog.push(entry);
    pushEffect({
      kind: "network",
      api: entry.api,
      method: entry.method,
      url: clip(entry.url, 320),
      status: entry.status,
      requestBody: entry.requestBody ? clip(entry.requestBody, 550) : undefined,
      responsePreview: entry.responseBody ? clip(entry.responseBody, 650) : undefined
    });
  }

  try {
    if (typeof window.fetch === "function" && !window.fetch.__eaPatched) {
      var origFetch = window.fetch;
      var patchedFetch = function (input, init) {
        var startedAt = Date.now();
        var url = typeof input === "string" ? input : (input && input.url) || String(input);
        var method = String((init && init.method) || (input && input.method) || "GET").toUpperCase();
        var reqHeaders = {};
        try {
          var rawH = (init && init.headers) || (input && input.headers);
          if (rawH) {
            if (typeof rawH.forEach === "function") {
              rawH.forEach(function (v, k) {
                reqHeaders[k] = /authorization|cookie/i.test(k) ? "<REDACTED>" : clip(v, 220);
              });
            } else if (typeof rawH === "object") {
              Object.keys(rawH).forEach(function (k) {
                reqHeaders[k] = /authorization|cookie/i.test(k) ? "<REDACTED>" : clip(rawH[k], 220);
              });
            }
          }
        } catch (_) {}

        var reqBody = null;
        try {
          if (init && init.body) {
            if (typeof init.body === "string") reqBody = scrubSecrets(init.body, 7000);
            else if (typeof URLSearchParams !== "undefined" && init.body instanceof URLSearchParams) reqBody = scrubSecrets(init.body.toString(), 3500);
            else if (typeof FormData !== "undefined" && init.body instanceof FormData) {
              var fdObj = {};
              init.body.forEach(function (v, k) {
                fdObj[k] = SENSITIVE_KEY_RE.test(k) ? "<REDACTED>" : typeof v === "string" ? clip(v, 500) : "[File/Blob]";
              });
              reqBody = JSON.stringify(fdObj);
            }
          }
        } catch (_) {}

        var p = origFetch.apply(this, arguments);
        try {
          p.then(
            function (res) {
              try {
                if (!res || /^chrome-extension:/i.test(url)) return;
                var ct = (res.headers && res.headers.get && res.headers.get("content-type")) || "";
                var entry = {
                  api: "fetch",
                  method: method,
                  url: url,
                  status: res.status,
                  mimeType: ct,
                  requestHeaders: reqHeaders,
                  requestBody: reqBody,
                  durationMs: Date.now() - startedAt,
                  pagePath: location.pathname + location.search,
                  timestamp: Date.now()
                };
                var readable =
                  /json|x-component|graphql|text\/plain|xml/i.test(ct) ||
                  /\/api\/|\/graphql|\/trpc|_rsc=/i.test(url) ||
                  Boolean(reqHeaders["Next-Action"] || reqHeaders["next-action"]);
                if (readable && typeof res.clone === "function" && !/event-stream/i.test(ct)) {
                  res.clone().text().then(function (txt) {
                    entry.responseBody = scrubSecrets(txt, 12000);
                    recordNetworkEntry(entry);
                  }).catch(function () {
                    recordNetworkEntry(entry);
                  });
                } else {
                  recordNetworkEntry(entry);
                }
              } catch (_) {}
            },
            function () {}
          );
        } catch (_) {}
        return p;
      };
      patchedFetch.__eaPatched = true;
      window.fetch = patchedFetch;
    }
  } catch (_) {}

  try {
    if (!XMLHttpRequest.prototype.open.__eaPatched) {
      var xhrMap = new WeakMap();
      var origXhrOpen = XMLHttpRequest.prototype.open;
      var origXhrSetHeader = XMLHttpRequest.prototype.setRequestHeader;
      var origXhrSend = XMLHttpRequest.prototype.send;

      XMLHttpRequest.prototype.open = function (method, url) {
        try { xhrMap.set(this, { method: String(method || "GET").toUpperCase(), url: String(url || ""), headers: {}, startedAt: Date.now() }); } catch (_) {}
        return origXhrOpen.apply(this, arguments);
      };
      XMLHttpRequest.prototype.open.__eaPatched = true;
      XMLHttpRequest.prototype.setRequestHeader = function (k, v) {
        try {
          var m = xhrMap.get(this);
          if (m) m.headers[k] = /authorization|cookie/i.test(k) ? "<REDACTED>" : clip(v, 200);
        } catch (_) {}
        return origXhrSetHeader.apply(this, arguments);
      };
      XMLHttpRequest.prototype.send = function (body) {
        try {
          var xhr = this;
          var meta = xhrMap.get(xhr);
          if (meta) {
            meta.startedAt = Date.now();
            meta.body = typeof body === "string" ? scrubSecrets(body, 7000) : null;
            origAddEvent.call(xhr, "loadend", function () {
              var respBody = null;
              try {
                if (xhr.responseType === "" || xhr.responseType === "text") respBody = scrubSecrets(xhr.responseText || "", 12000);
                else if (xhr.responseType === "json" && xhr.response) respBody = scrubSecrets(JSON.stringify(xhr.response), 12000);
              } catch (_) {}
              recordNetworkEntry({
                api: "xhr",
                method: meta.method,
                url: meta.url,
                status: xhr.status,
                mimeType: xhr.getResponseHeader("content-type") || "",
                requestHeaders: meta.headers,
                requestBody: meta.body,
                responseBody: respBody,
                durationMs: Date.now() - meta.startedAt,
                pagePath: location.pathname + location.search,
                timestamp: Date.now()
              });
            });
          }
        } catch (_) {}
        return origXhrSend.apply(this, arguments);
      };
    }
  } catch (_) {}

  try {
    if (typeof window.WebSocket === "function" && !window.WebSocket.__eaPatched) {
      var OrigWS = window.WebSocket;
      var PatchedWS = function (url, protocols) {
        var ws = arguments.length > 1 ? new OrigWS(url, protocols) : new OrigWS(url);
        try {
          var wsUrl = String(url || "");
          var origSend = ws.send;
          ws.send = function (data) {
            try {
              if (typeof data === "string" && REGISTRY.wsLog.length < 280) {
                REGISTRY.wsLog.push({ url: wsUrl, direction: "client->server", payload: scrubSecrets(data, 4000), timestamp: Date.now() });
                pushEffect({ kind: "websocket-send", url: clip(wsUrl, 160), payload: scrubSecrets(data, 350) });
              }
            } catch (_) {}
            return origSend.apply(this, arguments);
          };
          origAddEvent.call(ws, "message", function (ev) {
            try {
              if (ev && typeof ev.data === "string" && REGISTRY.wsLog.length < 280) {
                REGISTRY.wsLog.push({ url: wsUrl, direction: "server->client", payload: scrubSecrets(ev.data, 4000), timestamp: Date.now() });
              }
            } catch (_) {}
          });
        } catch (_) {}
        return ws;
      };
      PatchedWS.prototype = OrigWS.prototype;
      PatchedWS.CONNECTING = OrigWS.CONNECTING;
      PatchedWS.OPEN = OrigWS.OPEN;
      PatchedWS.CLOSING = OrigWS.CLOSING;
      PatchedWS.CLOSED = OrigWS.CLOSED;
      PatchedWS.__eaPatched = true;
      Object.setPrototypeOf(PatchedWS, OrigWS);
      window.WebSocket = PatchedWS;
    }
  } catch (_) {}

  try {
    if (typeof window.EventSource === "function" && !window.EventSource.__eaPatched) {
      var OrigES = window.EventSource;
      var PatchedES = function (url, conf) {
        var es = arguments.length > 1 ? new OrigES(url, conf) : new OrigES(url);
        try {
          var esUrl = String(url || "");
          origAddEvent.call(es, "message", function (ev) {
            if (ev && typeof ev.data === "string" && REGISTRY.sseLog.length < 240) {
              REGISTRY.sseLog.push({ url: esUrl, eventName: ev.type || "message", data: scrubSecrets(ev.data, 4000), timestamp: Date.now() });
            }
          });
        } catch (_) {}
        return es;
      };
      PatchedES.prototype = OrigES.prototype;
      PatchedES.__eaPatched = true;
      Object.setPrototypeOf(PatchedES, OrigES);
      window.EventSource = PatchedES;
    }
  } catch (_) {}

  try {
    if (!history.pushState.__eaPatched) {
      ["pushState", "replaceState"].forEach(function (op) {
        var orig = history[op];
        var wrapped = function (_state, _title, url) {
          var res = orig.apply(this, arguments);
          try {
            var dest = url !== undefined && url !== null ? String(url) : location.pathname + location.search;
            if (REGISTRY.navigationLog.length < 140) REGISTRY.navigationLog.push({ op: op, url: dest, timestamp: Date.now() });
            pushEffect({ kind: "route", op: op, url: clip(dest, 240) });
            window.dispatchEvent(new CustomEvent("__exactapp_route_changed__", { detail: { op: op, url: dest, href: location.href } }));
          } catch (_) {}
          return res;
        };
        wrapped.__eaPatched = true;
        history[op] = wrapped;
      });
    }
  } catch (_) {}

  try {
    if (!Storage.prototype.setItem.__eaPatched) {
      var origSetItem = Storage.prototype.setItem;
      var wrappedSetItem = function (key, val) {
        try {
          var k = String(key || "");
          if (k.indexOf("__ea_") !== 0 && k.indexOf("__em_") !== 0) {
            var area = this === localStorage ? "localStorage" : "sessionStorage";
            var safeVal = SENSITIVE_KEY_RE.test(k) ? "<REDACTED>" : scrubSecrets(String(val || ""), 600);
            if (REGISTRY.storageOps.length < 140) REGISTRY.storageOps.push({ area: area, op: "setItem", key: k, valuePreview: safeVal });
            pushEffect({ kind: "storage", area: area, op: "setItem", key: k, value: safeVal });
          }
        } catch (_) {}
        return origSetItem.apply(this, arguments);
      };
      wrappedSetItem.__eaPatched = true;
      Storage.prototype.setItem = wrappedSetItem;
    }
  } catch (_) {}

  // 5. Canvas 2D Draw/Transform Profiler + WebGL Shader/Uniform Capture
  function instrumentCanvas2D(ctx, canvas) {
    if (!ctx || ctx.__ea2dInstrumented) return;
    ctx.__ea2dInstrumented = true;
    var prof = { ops: {}, transforms: [], fonts: [], sampleTexts: [] };
    REGISTRY.canvas2dProfiles.set(canvas, prof);
    var budget = 0;
    ["setTransform", "transform", "translate", "scale", "rotate", "drawImage", "fillRect", "strokeRect", "roundRect", "bezierCurveTo", "arc", "fillText", "strokeText"].forEach(function (opName) {
      var orig = ctx[opName];
      if (typeof orig !== "function") return;
      ctx[opName] = function () {
        if (budget < 5000) {
          budget++;
          prof.ops[opName] = (prof.ops[opName] || 0) + 1;
          if ((opName === "setTransform" || opName === "scale" || opName === "translate") && prof.transforms.length < 12) {
            var argsStr = opName + "(" + Array.prototype.slice.call(arguments, 0, 6).map(function (n) {
              return typeof n === "number" ? Math.round(n * 1000) / 1000 : String(n);
            }).join(", ") + ")";
            if (prof.transforms.indexOf(argsStr) === -1) prof.transforms.push(argsStr);
          }
          if ((opName === "fillText" || opName === "strokeText") && prof.sampleTexts.length < 14 && typeof arguments[0] === "string") {
            var t = clip(arguments[0], 48);
            if (t && prof.sampleTexts.indexOf(t) === -1) prof.sampleTexts.push(t);
          }
        }
        return orig.apply(this, arguments);
      };
    });
  }

  function instrumentWebGLPrototype(Proto) {
    if (!Proto || Proto.__eaGlInstrumented) return;
    Proto.__eaGlInstrumented = true;
    try {
      var origShaderSource = Proto.shaderSource;
      Proto.shaderSource = function (shader, source) {
        try {
          var canvas = this && this.canvas;
          if (canvas && typeof source === "string" && source.length > 20) {
            var meta = REGISTRY.webglContexts.get(canvas);
            if (!meta) {
              meta = { contextType: "webgl", shaders: [], uniforms: {} };
              REGISTRY.webglContexts.set(canvas, meta);
            }
            if (meta.shaders.length < 14) {
              var isFrag = /gl_FragColor|out\s+vec4|sampler2D|fragColor/i.test(source) && !/gl_Position/i.test(source);
              var trimmed = source.length > 3000 ? source.slice(0, 3000) + "\n/* ...shader truncated... */" : source;
              if (!meta.shaders.some(function (s) { return s.source === trimmed; })) {
                meta.shaders.push({ stage: isFrag ? "fragment" : "vertex", source: trimmed });
              }
            }
          }
        } catch (_) {}
        return origShaderSource.apply(this, arguments);
      };
    } catch (_) {}
  }

  try {
    if (typeof window.WebGLRenderingContext !== "undefined") instrumentWebGLPrototype(window.WebGLRenderingContext.prototype);
    if (typeof window.WebGL2RenderingContext !== "undefined") instrumentWebGLPrototype(window.WebGL2RenderingContext.prototype);
    if (!HTMLCanvasElement.prototype.getContext.__eaPatched) {
      var origGetContext = HTMLCanvasElement.prototype.getContext;
      var patchedGetCtx = function (type, attrs) {
        var modAttrs = (type === "webgl" || type === "webgl2") ? Object.assign({}, attrs || {}, { preserveDrawingBuffer: true }) : attrs;
        REGISTRY.canvasList.add(this);
        var ctx = origGetContext.call(this, type, modAttrs);
        try {
          if (ctx && type === "2d") instrumentCanvas2D(ctx, this);
          if (ctx && (type === "webgl" || type === "webgl2") && !REGISTRY.webglContexts.has(this)) {
            REGISTRY.webglContexts.set(this, { contextType: type, shaders: [], uniforms: {} });
          }
        } catch (_) {}
        return ctx;
      };
      patchedGetCtx.__eaPatched = true;
      HTMLCanvasElement.prototype.getContext = patchedGetCtx;
    }
  } catch (_) {}

  // ---------------------------------------------------------------------------
  // Helpers: Selector & Safe Deep Serialization
  // ---------------------------------------------------------------------------
  function getSelector(el) {
    if (!el || el.nodeType !== 1) return "unknown";
    var eaId = el.getAttribute("data-ea-id");
    var tag = el.tagName.toLowerCase();
    var idPart = el.id ? "#" + el.id : "";
    var cls = "";
    if (typeof el.className === "string" && el.className.trim()) {
      var parts = el.className
        .trim()
        .split(/\s+/)
        .filter(function (c) { return c && c.length < 38 && c.indexOf("__exactapp") === -1; })
        .slice(0, 2);
      if (parts.length) cls = "." + parts.join(".");
    }
    var role = el.getAttribute("role");
    var rolePart = role ? '[role="' + role + '"]' : "";
    return eaId ? tag + idPart + cls + rolePart + ' [data-ea-id="' + eaId + '"]' : tag + idPart + cls + rolePart;
  }

  function serializeState(val, depth, seen) {
    if (depth === undefined) depth = 0;
    if (val === null || val === undefined) return val === undefined ? undefined : null;
    var t = typeof val;
    if (t === "string") return scrubSecrets(val, 480);
    if (t === "number") return Number.isFinite(val) ? Math.round(val * 10000) / 10000 : String(val);
    if (t === "boolean") return val;
    if (t === "bigint") return String(val) + "n";
    if (t === "symbol") return undefined;
    if (t === "function") {
      var fnInfo = rawFnSource(val, 420);
      return fnInfo ? { __fn: fnInfo.name || "anonymous", preview: fnInfo.src.slice(0, 260) } : "[native/bound fn]";
    }
    if (depth > 4) return "[…]";
    seen = seen || new WeakSet();
    if (seen.has(val)) return "[circular]";
    try {
      if (val instanceof Node) return val.nodeType === 1 ? "[Element " + getSelector(val) + "]" : undefined;
      if (val instanceof Window || val instanceof Event) return undefined;
    } catch (_) {}
    seen.add(val);
    if (val instanceof Date) return val.toISOString();
    if (val instanceof Map) {
      var mOut = {};
      var mi = 0;
      val.forEach(function (v, k) { if (mi++ < 35) mOut[String(k)] = serializeState(v, depth + 1, seen); });
      return { __map: mOut };
    }
    if (val instanceof Set) {
      return { __set: Array.from(val).slice(0, 40).map(function (v) { return serializeState(v, depth + 1, seen); }) };
    }
    if (Array.isArray(val)) {
      var arr = val.slice(0, 40).map(function (v) {
        var s = serializeState(v, depth + 1, seen);
        return s === undefined ? null : s;
      });
      if (val.length > 40) arr.push("[… " + (val.length - 40) + " more]");
      return arr;
    }
    var out = {};
    var keys;
    try { keys = Object.keys(val); } catch (_) { return undefined; }
    var count = 0;
    for (var i = 0; i < keys.length && count < 55; i++) {
      var k = keys[i];
      if (k === "ownerDocument" || k === "_owner" || k === "$$typeof" || k === "children" || k.indexOf("__react") === 0 || k.indexOf("__v_") === 0) {
        continue;
      }
      if (SENSITIVE_KEY_RE.test(k)) {
        out[k] = "<REDACTED>";
        count++;
        continue;
      }
      try {
        var sv = serializeState(val[k], depth + 1, seen);
        if (sv !== undefined) {
          out[k] = sv;
          count++;
        }
      } catch (_) {}
    }
    return out;
  }

  function reactKeysOf(el) {
    var keys = Object.keys(el);
    var out = { fiber: null, props: null };
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (k.indexOf("__reactFiber$") === 0 || k.indexOf("__reactInternalInstance$") === 0) out.fiber = k;
      else if (k.indexOf("__reactProps$") === 0) out.props = k;
    }
    return out;
  }

  // ---------------------------------------------------------------------------
  // NEW IN v2.0: Deep Property-Inspector & Editing Control Binding Matrix
  // (Captures Webflow / Framer / Canva / Figma / Zapier style right/left property panels!)
  // ---------------------------------------------------------------------------
  function findInspectorSectionHeading(el) {
    var cur = el;
    var hops = 0;
    while (cur && cur !== document.body && hops++ < 7) {
      var heading = cur.querySelector && cur.querySelector("h2, h3, h4, summary, legend, [class*='section-title' i], [class*='group-title' i], [class*='panel-header' i]");
      if (heading && heading !== el && !heading.contains(el)) {
        var t = (heading.textContent || "").replace(/\s+/g, " ").trim();
        if (t && t.length <= 44) return t;
      }
      var aria = cur.getAttribute && (cur.getAttribute("aria-label") || cur.getAttribute("data-section") || cur.getAttribute("data-panel"));
      if (aria && aria.length <= 44) return aria;
      cur = cur.parentElement;
    }
    return "General Controls";
  }

  function findNearbyPropertyLabel(el) {
    var aria = el.getAttribute("aria-label") || el.getAttribute("title") || el.getAttribute("name") || el.getAttribute("data-prop");
    if (aria && aria.trim()) return clip(aria.trim(), 48);
    if (el.id) {
      try {
        var explicitLab = document.querySelector('label[for="' + CSS.escape(el.id) + '"]');
        if (explicitLab) return clip(explicitLab.textContent.trim(), 48);
      } catch (_) {}
    }
    var wrapLab = el.closest && el.closest("label");
    if (wrapLab) {
      var clone = wrapLab.cloneNode(true);
      var inputs = clone.querySelectorAll("input, select, textarea, button");
      for (var i = 0; i < inputs.length; i++) inputs[i].remove();
      var wt = (clone.textContent || "").replace(/\s+/g, " ").trim();
      if (wt) return clip(wt, 48);
    }
    var prev = el.previousElementSibling;
    if (prev && /^(LABEL|SPAN|DIV)$/.test(prev.tagName)) {
      var pt = (prev.textContent || "").replace(/\s+/g, " ").trim();
      if (pt && pt.length <= 36) return pt;
    }
    if (el.parentElement && el.parentElement.previousElementSibling) {
      var ppt = (el.parentElement.previousElementSibling.textContent || "").replace(/\s+/g, " ").trim();
      if (ppt && ppt.length <= 36) return ppt;
    }
    return clip((el.getAttribute("placeholder") || el.textContent || el.id || "").replace(/\s+/g, " ").trim(), 44);
  }

  function inspectPropertyEditorBindings(registerFnCallback) {
    var bindings = [];
    var seenEls = new Set();

    var controls = document.querySelectorAll(
      "aside input, aside select, aside textarea, aside button, aside [role='slider'], aside [role='switch'], aside [role='combobox'], aside [role='spinbutton'], aside [role='radiogroup'], " +
      "[class*='inspector' i] input, [class*='inspector' i] select, [class*='inspector' i] button, [class*='panel' i] input, [class*='panel' i] select, [class*='panel' i] button, " +
      "[class*='control' i] input, [class*='control' i] select, [class*='control' i] button, [data-prop], [data-action], " +
      "[role='toolbar'] button, header select, header input, header button, input[type='range'], input[type='color'], input[type='number']"
    );

    for (var i = 0; i < controls.length && bindings.length < 130; i++) {
      var el = controls[i];
      if (seenEls.has(el)) continue;
      if (el.closest && (el.closest("#__exactapp-host") || el.closest("#__exactmotion-host"))) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) continue;
      seenEls.add(el);

      var tag = el.tagName.toLowerCase();
      var typeAttr = (el.getAttribute("type") || "").toLowerCase();
      if (typeAttr === "password" || typeAttr === "hidden") continue;

      var role = (el.getAttribute("role") || "").toLowerCase();
      var controlKind = tag;
      if (typeAttr === "range" || role === "slider") controlKind = "slider";
      else if (typeAttr === "color") controlKind = "color-picker";
      else if (typeAttr === "number" || role === "spinbutton") controlKind = "number-scrub-input";
      else if (typeAttr === "checkbox" || role === "switch") controlKind = "toggle-switch";
      else if (tag === "select" || role === "combobox") controlKind = "dropdown-select";
      else if (role === "radiogroup") controlKind = "segmented-control";

      var curVal = undefined;
      var options = undefined;
      if (tag === "input") {
        curVal = typeAttr === "checkbox" || typeAttr === "radio" ? Boolean(el.checked) : clip(el.value, 100);
        if (el.min !== "" || el.max !== "" || el.step !== "") {
          options = { min: el.min || undefined, max: el.max || undefined, step: el.step || undefined };
        }
      } else if (tag === "select") {
        curVal = el.value;
        options = Array.prototype.slice.call(el.options || [], 0, 18).map(function (o) {
          return { value: clip(o.value, 48), label: clip((o.textContent || "").trim(), 48) };
        });
      } else if (role === "slider" || role === "spinbutton") {
        curVal = el.getAttribute("aria-valuenow");
        options = { min: el.getAttribute("aria-valuemin"), max: el.getAttribute("aria-valuemax") };
      } else if (role === "switch" || tag === "button") {
        curVal = el.getAttribute("aria-checked") || el.getAttribute("aria-pressed") || el.getAttribute("data-state") || undefined;
      }

      // Extract React JSX prop bindings (`onValueChange`, `onChange`, `property`, `unit`, etc.)
      var handlerIds = [];
      var propHints = {};
      var rk = reactKeysOf(el);
      if (rk.props && el[rk.props]) {
        var rp = el[rk.props];
        Object.keys(rp).forEach(function (pk) {
          if (/^on[A-Z]/.test(pk) && typeof rp[pk] === "function" && registerFnCallback) {
            var fid = registerFnCallback(rp[pk], 5500);
            if (fid && handlerIds.indexOf(fid) === -1) handlerIds.push(pk + "->" + fid);
          } else if (/^(name|property|prop|unit|units|min|max|step|axis|variant|mode)$/i.test(pk) && typeof rp[pk] !== "object") {
            propHints[pk] = rp[pk];
          }
        });
      }
      var directListeners = REGISTRY.logicListeners.get(el);
      if (directListeners && registerFnCallback) {
        directListeners.forEach(function (dl) {
          var fid = registerFnCallback(dl.fn, 5500);
          if (fid && handlerIds.indexOf(dl.type + "->" + fid) === -1) handlerIds.push(dl.type + "->" + fid);
        });
      }

      // Detect adjacent unit selector (e.g., `px` / `%` / `rem` / `auto` pill right next to a Webflow/Framer number input!)
      var unitSibling = el.nextElementSibling;
      var detectedUnit = null;
      if (unitSibling && unitSibling.textContent) {
        var ut = unitSibling.textContent.trim();
        if (/^(px|%|rem|em|vw|vh|dvh|fr|deg|ms|s|auto|none)$/i.test(ut)) detectedUnit = ut;
      }

      bindings.push({
        sectionGroup: findInspectorSectionHeading(el),
        propertyLabel: findNearbyPropertyLabel(el),
        controlKind: controlKind,
        selector: getSelector(el),
        currentValue: curVal,
        unit: detectedUnit || propHints.unit || undefined,
        constraintsOrOptions: options,
        frameworkPropHints: Object.keys(propHints).length ? propHints : undefined,
        boundHandlers: handlerIds.length ? handlerIds : undefined
      });
    }

    return bindings;
  }

  // ---------------------------------------------------------------------------
  // NEW IN v2.0: Deep Live-Mode State-Diff Engine (Before -> After Exact Path Diffs!)
  // ---------------------------------------------------------------------------
  function flattenStateForDiff(prefix, obj, outMap, depth) {
    if (depth > 3 || obj === null || obj === undefined) {
      outMap[prefix] = JSON.stringify(obj);
      return;
    }
    if (typeof obj !== "object") {
      outMap[prefix] = JSON.stringify(obj);
      return;
    }
    if (Array.isArray(obj)) {
      outMap[prefix + ".length"] = String(obj.length);
      for (var i = 0; i < Math.min(obj.length, 8); i++) {
        flattenStateForDiff(prefix + "[" + i + "]", obj[i], outMap, depth + 1);
      }
      return;
    }
    var keys = Object.keys(obj);
    for (var k = 0; k < Math.min(keys.length, 30); k++) {
      var key = keys[k];
      if (key === "__fn" || key === "preview") continue;
      flattenStateForDiff(prefix + "." + key, obj[key], outMap, depth + 1);
    }
  }

  function computeStateDiffAgainstPrevious(frameworkStoresReport) {
    var nextFlat = {};
    var stores = (frameworkStoresReport && frameworkStoresReport.externalStores) || [];
    for (var s = 0; s < stores.length; s++) {
      var st = stores[s];
      var sName = (st.storeId || st.consumedByComponent || st.storeKind || "Store") + "#" + s;
      if (st.stateSlice) flattenStateForDiff("Store(" + sName + ")", st.stateSlice, nextFlat, 0);
      else if (st.state) flattenStateForDiff("Store(" + sName + ")", st.state, nextFlat, 0);
    }

    var comps = (frameworkStoresReport && frameworkStoresReport.components) || [];
    for (var c = 0; c < Math.min(comps.length, 30); c++) {
      var comp = comps[c];
      if (comp.hooks) {
        for (var h = 0; h < comp.hooks.length; h++) {
          var hk = comp.hooks[h];
          flattenStateForDiff(comp.name + "." + hk.hook + "[" + hk.index + "]", hk.value, nextFlat, 0);
        }
      } else if (comp.setupState) {
        flattenStateForDiff(comp.name + ".setupState", comp.setupState, nextFlat, 0);
      }
    }

    var diffs = [];
    var prevFlat = LIVE_SESSION.lastFullStateMap;
    if (prevFlat) {
      var allKeys = new Set(Object.keys(prevFlat).concat(Object.keys(nextFlat)));
      allKeys.forEach(function (path) {
        if (diffs.length >= 40) return;
        var a = prevFlat[path];
        var b = nextFlat[path];
        if (a !== b) {
          diffs.push({
            statePath: path,
            from: a !== undefined ? clip(a, 180) : "(unset)",
            to: b !== undefined ? clip(b, 180) : "(removed)"
          });
        }
      });
    }
    LIVE_SESSION.lastFullStateMap = nextFlat;
    return diffs;
  }

  // ---------------------------------------------------------------------------
  // Meta-Framework, RSC Flight & Lazy Manifest Inspector
  // ---------------------------------------------------------------------------
  function inspectMetaFrameworkAndBundles() {
    var meta = {
      detectedFrameworks: [],
      ssrBootstrapData: {},
      discoveredRoutes: [],
      lazyChunkUrls: [],
      rscFlightPayloads: [],
      webpackChunkIds: []
    };
    var origin = location.origin;

    try {
      if (window.__NEXT_DATA__) {
        meta.detectedFrameworks.push("Next.js");
        meta.ssrBootstrapData.nextData = {
          page: window.__NEXT_DATA__.page,
          query: window.__NEXT_DATA__.query,
          buildId: window.__NEXT_DATA__.buildId,
          pagePropsPreview: serializeState(window.__NEXT_DATA__.props && window.__NEXT_DATA__.props.pageProps, 3)
        };
        if (window.__NEXT_DATA__.page) meta.discoveredRoutes.push(window.__NEXT_DATA__.page);
      }
      if (window.__BUILD_MANIFEST && typeof window.__BUILD_MANIFEST === "object") {
        Object.keys(window.__BUILD_MANIFEST).forEach(function (rk) {
          if (rk.indexOf("/") === 0 && rk !== "/_error" && rk !== "/_app" && meta.discoveredRoutes.indexOf(rk) === -1) {
            meta.discoveredRoutes.push(rk);
          }
          var files = window.__BUILD_MANIFEST[rk];
          if (Array.isArray(files)) {
            files.forEach(function (f) {
              if (typeof f === "string" && /\.js$/.test(f) && meta.lazyChunkUrls.length < 110) {
                var full = f.indexOf("http") === 0 ? f : origin + "/_next/" + f.replace(/^\/+/, "");
                if (meta.lazyChunkUrls.indexOf(full) === -1) meta.lazyChunkUrls.push(full);
              }
            });
          }
        });
      }
    } catch (_) {}

    try {
      if (Array.isArray(window.__next_f)) {
        if (meta.detectedFrameworks.indexOf("Next.js App Router (RSC Flight)") === -1) {
          meta.detectedFrameworks.push("Next.js App Router (RSC Flight)");
        }
        var combined = "";
        for (var i = 0; i < window.__next_f.length && combined.length < 55000; i++) {
          var item = window.__next_f[i];
          if (Array.isArray(item) && typeof item[1] === "string") combined += item[1] + "\n";
        }
        if (combined) {
          var clientRefs = [];
          var serverProps = [];
          combined.split("\n").forEach(function (rawLine) {
            var line = rawLine.trim();
            var colon = line.indexOf(":");
            if (colon === -1 || colon > 8) return;
            var body = line.slice(colon + 1);
            if (body.indexOf("I[") === 0 && clientRefs.length < 50) {
              try {
                var refArr = JSON.parse(body.slice(1));
                clientRefs.push({ moduleId: refArr[0], chunks: refArr[1], exportName: refArr[2] });
                if (Array.isArray(refArr[1])) {
                  refArr[1].forEach(function (ch) {
                    if (typeof ch === "string" && ch.indexOf("static/chunks/") !== -1 && meta.lazyChunkUrls.length < 110) {
                      var u = origin + "/_next/" + ch.replace(/^\/+/, "");
                      if (!/\.js$/.test(u)) u += ".js";
                      if (meta.lazyChunkUrls.indexOf(u) === -1) meta.lazyChunkUrls.push(u);
                    }
                  });
                }
              } catch (_) {}
            } else if ((body[0] === "{" || body[0] === "[") && serverProps.length < 24) {
              if (!/"children":\s*\[/.test(body) || /"initialTree"|"parallelRoutes"|"data"/i.test(body)) {
                serverProps.push(scrubSecrets(body, 1500));
              }
            }
          });
          meta.rscFlightPayloads.push({
            source: "self.__next_f (Initial SSR Flight Stream)",
            clientComponentModules: clientRefs,
            extractedServerPropsSamples: serverProps
          });
        }
      }
    } catch (_) {}

    try {
      if (window.__remixContext) {
        meta.detectedFrameworks.push("Remix / React Router v7");
        var rManifest = window.__remixContext.manifest && window.__remixContext.manifest.routes;
        if (rManifest) {
          Object.keys(rManifest).forEach(function (rk) {
            var r = rManifest[rk];
            if (r && r.path) meta.discoveredRoutes.push("/" + r.path.replace(/^\/+/, ""));
            if (r && r.module && meta.lazyChunkUrls.length < 110) {
              meta.lazyChunkUrls.push(new URL(r.module, location.href).href);
            }
          });
        }
      }
      if (window.__NUXT__) {
        meta.detectedFrameworks.push("Nuxt");
        meta.ssrBootstrapData.nuxtState = serializeState(window.__NUXT__.data || window.__NUXT__.state, 3);
      }
    } catch (_) {}

    try {
      Object.keys(window).forEach(function (wk) {
        if (wk.indexOf("webpackChunk") === 0 && Array.isArray(window[wk])) {
          meta.detectedFrameworks.push("Webpack (" + wk + ")");
          window[wk].forEach(function (entry) {
            if (Array.isArray(entry) && Array.isArray(entry[0])) {
              entry[0].forEach(function (cid) {
                if (meta.webpackChunkIds.length < 80 && meta.webpackChunkIds.indexOf(String(cid)) === -1) {
                  meta.webpackChunkIds.push(String(cid));
                }
              });
            }
          });
        }
      });
    } catch (_) {}

    return meta;
  }

  // ---------------------------------------------------------------------------
  // React 18/19 Fiber, External Stores (Zustand / Redux / TanStack Query), Vue/Pinia
  // ---------------------------------------------------------------------------
  function inspectStateStoresAndFrameworkTree(scopeRoot) {
    var rootEl = scopeRoot && scopeRoot.nodeType === 1 ? scopeRoot : document.body || document.documentElement;
    var sampleNodes = [rootEl];
    var allDom = rootEl.querySelectorAll("*");
    var stride = Math.max(1, Math.floor(allDom.length / 1200));
    for (var i = 0; i < allDom.length && sampleNodes.length < 1250; i += stride) {
      if (!allDom[i].closest || !allDom[i].closest("#__exactapp-host")) sampleNodes.push(allDom[i]);
    }

    var components = [];
    var externalStores = [];
    var reducers = [];
    var contextValues = [];
    var framerMotionConfigs = [];
    var vuePiniaStores = [];

    var seenFibers = new Set();
    var seenStoreSnaps = new Set();
    var seenCompSigs = new Set();
    var motionKeys = ["initial", "animate", "exit", "whileHover", "whileTap", "whileInView", "variants", "transition", "layout", "layoutId", "drag"];

    for (var n = 0; n < sampleNodes.length; n++) {
      var el = sampleNodes[n];
      var rk = reactKeysOf(el);

      if (rk.props && el[rk.props] && framerMotionConfigs.length < 45) {
        var rp = el[rk.props];
        var mFound = {};
        var hasM = false;
        for (var m = 0; m < motionKeys.length; m++) {
          var mk = motionKeys[m];
          if (rp[mk] !== undefined) {
            mFound[mk] = serializeState(rp[mk], 2);
            hasM = true;
          }
        }
        if (hasM) framerMotionConfigs.push({ selector: getSelector(el), motionProps: mFound });
      }

      if (rk.fiber && el[rk.fiber]) {
        var fiber = el[rk.fiber];
        var hops = 0;
        while (fiber && hops++ < 42) {
          if (seenFibers.has(fiber) || (fiber.alternate && seenFibers.has(fiber.alternate))) break;
          seenFibers.add(fiber);

          if (fiber.tag === 10 && fiber.memoizedProps && "value" in fiber.memoizedProps && contextValues.length < 28) {
            var ctxVal = fiber.memoizedProps.value;
            if (ctxVal && typeof ctxVal === "object") {
              if (typeof ctxVal.getQueryCache === "function") {
                try {
                  var qAll = ctxVal.getQueryCache().getAll();
                  externalStores.push({
                    storeKind: "TanStack QueryClient Cache",
                    queryCount: qAll.length,
                    cachedQueries: qAll.slice(0, 32).map(function (q) {
                      return { queryKey: serializeState(q.queryKey, 2), status: q.state && q.state.status, dataSample: serializeState(q.state && q.state.data, 2) };
                    })
                  });
                } catch (_) {}
              } else if (ctxVal.store && typeof ctxVal.store.getState === "function") {
                try {
                  externalStores.push({ storeKind: "Redux Store (Context)", state: serializeState(ctxVal.store.getState(), 3) });
                } catch (_) {}
              } else {
                var serCtx = serializeState(ctxVal, 2);
                if (serCtx && Object.keys(serCtx).length > 0) {
                  contextValues.push({ nearSelector: getSelector(el), value: serCtx });
                }
              }
            }
          }

          var fnType = fiber.elementType || fiber.type;
          var compFn = typeof fnType === "function" ? fnType : fnType && typeof fnType === "object" && typeof fnType.render === "function" ? fnType.render : null;

          if (compFn) {
            var cName = compFn.displayName || compFn.name || "Component";
            var hook = fiber.memoizedState;
            var hIdx = 0;
            var hookSummary = [];

            while (hook && hIdx < 42) {
              var ms = hook.memoizedState;
              if (ms && typeof ms === "object" && "value" in ms && typeof ms.getSnapshot === "function" && externalStores.length < 34) {
                try {
                  var snapVal = ms.value !== undefined ? ms.value : ms.getSnapshot();
                  if (snapVal && typeof snapVal === "object") {
                    var snapKeys = Object.keys(snapVal).sort().join(",");
                    if (snapKeys.length > 2 && !seenStoreSnaps.has(snapKeys)) {
                      seenStoreSnaps.add(snapKeys);
                      var getterInfo = rawFnSource(ms.getSnapshot, 800);
                      externalStores.push({
                        storeKind: "External Store (Zustand / useSyncExternalStore)",
                        consumedByComponent: cName,
                        selectorFn: getterInfo ? getterInfo.src : undefined,
                        stateSlice: serializeState(snapVal, 3)
                      });
                    }
                  }
                } catch (_) {}
              } else if (hook.queue && typeof hook.queue === "object" && ("lastRenderedReducer" in hook.queue || typeof hook.queue.dispatch === "function")) {
                var stateVal = "lastRenderedState" in hook.queue ? hook.queue.lastRenderedState : ms;
                var redFn = hook.queue.lastRenderedReducer;
                var redInfo = typeof redFn === "function" && redFn.name !== "basicStateReducer" ? rawFnSource(redFn, 5000) : null;
                var isCustomRed = Boolean(redInfo && redInfo.length >= 90);
                if (isCustomRed && reducers.length < 24) {
                  reducers.push({
                    component: cName,
                    reducerName: redInfo.name || "reducer",
                    currentState: serializeState(stateVal, 2),
                    reducerSource: redInfo.src
                  });
                }
                if (hookSummary.length < 18) {
                  hookSummary.push({ hook: isCustomRed ? "useReducer" : "useState", index: hIdx, value: serializeState(stateVal, 2) });
                }
              }
              hook = hook.next;
              hIdx++;
            }

            var compSig = cName + "::" + hookSummary.length;
            if (!seenCompSigs.has(compSig) && components.length < 65 && !/^(Primitive|Slot|PresenceChild|AnimatePresence|MotionComponent|Context|Provider|Fragment)$/i.test(cName)) {
              seenCompSigs.add(compSig);
              var fnPrev = rawFnSource(compFn, 1800);
              components.push({
                framework: "React",
                name: cName,
                mountedNear: getSelector(el),
                props: serializeState(fiber.memoizedProps, 2),
                hooks: hookSummary.length ? hookSummary : undefined,
                renderSourcePreview: fnPrev ? clip(fnPrev.src, 1100) : undefined
              });
            }
          }
          fiber = fiber.return;
        }
      }

      try {
        var vue3 = el.__vueParentComponent;
        if (vue3 && vuePiniaStores.length < 16) {
          var gp = vue3.appContext && vue3.appContext.config && vue3.appContext.config.globalProperties;
          if (gp && gp.$pinia && gp.$pinia._s instanceof Map && vuePiniaStores.length === 0) {
            gp.$pinia._s.forEach(function (store, storeId) {
              vuePiniaStores.push({ storeKind: "Pinia Store", storeId: storeId, state: serializeState(store.$state, 3) });
            });
          }
          var vName = (vue3.type && (vue3.type.name || vue3.type.__name)) || "VueComponent";
          if (!seenCompSigs.has("vue::" + vName) && components.length < 65) {
            seenCompSigs.add("vue::" + vName);
            components.push({ framework: "Vue 3", name: vName, mountedNear: getSelector(el), props: serializeState(vue3.props, 2), setupState: serializeState(vue3.setupState, 2) });
          }
        }
      } catch (_) {}
    }

    return {
      components: components,
      externalStores: externalStores.concat(vuePiniaStores),
      reducers: reducers,
      contextProviders: contextValues,
      framerMotionNodes: framerMotionConfigs
    };
  }

  // ---------------------------------------------------------------------------
  // Archetype, Canvas, Viewport Camera, Selection Handles, Layer Tree & Workbench Analyzer
  // ---------------------------------------------------------------------------
  function inspectEditorCanvasAndWorkbenchArchetypes() {
    var report = {
      detectedArchetypes: [],
      canvasCameraAndSelectionMechanics: null,
      layerAndNavigatorTree: null,
      nodeGraphWorkflow: null,
      canvasAndSceneEngines: [],
      codeAndRichTextEditors: [],
      visualStageAndInspector: null,
      agenticStreamingUi: null,
      ipcAndDragDropProtocols: {
        ipcMessagesSample: REGISTRY.ipcMessages.slice(-24),
        dragDropMimeSchemas: REGISTRY.dragDropSchemas.slice(-16),
        clipboardSchemas: REGISTRY.clipboardSchemas.slice(-12)
      }
    };

    // 1. Viewport Camera (Pan/Zoom), Selection Box & Resize/Snap Guides (Webflow / Framer / Canva / Figma / React Flow)
    try {
      var zoomReadout = document.querySelector('[aria-label*="zoom" i], [title*="zoom" i], [class*="zoom" i]');
      var selectionOverlays = document.querySelectorAll(
        '[class*="selection-box" i], [class*="bounding-box" i], [class*="transform-box" i], [class*="resize-handle" i], [data-handle], .react-flow__nodesselection'
      );
      var transformStages = document.querySelectorAll(
        '.react-flow__viewport, [class*="artboard" i], [class*="canvas-viewport" i], [class*="stage-inner" i], [style*="scale("], [style*="matrix("]'
      );
      var cameraSamples = [];
      for (var ts = 0; ts < transformStages.length && cameraSamples.length < 6; ts++) {
        var stEl = transformStages[ts];
        if (stEl.closest && stEl.closest("#__exactapp-host")) continue;
        var cs = getComputedStyle(stEl);
        if (cs.transform && cs.transform !== "none") {
          cameraSamples.push({
            selector: getSelector(stEl),
            transformMatrix: cs.transform,
            transformOrigin: cs.transformOrigin
          });
        }
      }
      var breadcrumbs = document.querySelector('[aria-label*="breadcrumb" i], [class*="breadcrumb" i]');
      if (zoomReadout || selectionOverlays.length > 0 || cameraSamples.length > 0 || breadcrumbs) {
        report.canvasCameraAndSelectionMechanics = {
          zoomControlText: zoomReadout ? clip((zoomReadout.textContent || zoomReadout.value || "").trim(), 32) : undefined,
          activeSelectionAndHandleNodesCount: selectionOverlays.length,
          sampleSelectionSelectors: Array.prototype.slice.call(selectionOverlays, 0, 8).map(getSelector),
          viewportCameraTransforms: cameraSamples,
          elementHierarchyBreadcrumbBar: breadcrumbs ? clip((breadcrumbs.textContent || "").replace(/\s+/g, " ").trim(), 120) : undefined
        };
      }
    } catch (_) {}

    // 2. Layer / Navigator / Scene Hierarchy Tree (`[role="tree"]`, Navigator panels)
    try {
      var treeEl = document.querySelector('[role="tree"], [class*="layer-tree" i], [class*="navigator" i], [class*="hierarchy" i]');
      if (treeEl && !(treeEl.closest && treeEl.closest("#__exactapp-host"))) {
        var treeItems = treeEl.querySelectorAll('[role="treeitem"], li, [class*="layer-item" i], [class*="node-row" i]');
        report.layerAndNavigatorTree = {
          containerSelector: getSelector(treeEl),
          visibleNodeCount: treeItems.length,
          sampleNodes: Array.prototype.slice.call(treeItems, 0, 14).map(function (ti) {
            return {
              selector: getSelector(ti),
              label: clip((ti.textContent || "").replace(/\s+/g, " ").trim(), 60),
              draggable: ti.draggable || ti.getAttribute("draggable") === "true"
            };
          })
        };
      }
    } catch (_) {}

    // 3. Node-Graph / Workflow Automation Builders
    try {
      var rfContainer = document.querySelector(".react-flow, .xy-flow, [data-testid='rf__wrapper']");
      var rfNodes = document.querySelectorAll(".react-flow__node, [data-nodeid], [data-node-id]");
      var rfEdges = document.querySelectorAll(".react-flow__edge");
      if (rfContainer || rfNodes.length > 0) {
        report.detectedArchetypes.push("Node-Graph / Workflow Automation Builder");
        var sampledNodes = [];
        for (var i = 0; i < rfNodes.length && sampledNodes.length < 28; i++) {
          var nd = rfNodes[i];
          var r = nd.getBoundingClientRect();
          var rk = reactKeysOf(nd);
          sampledNodes.push({
            id: nd.getAttribute("data-id") || nd.getAttribute("data-nodeid") || nd.id || "node-" + i,
            typeClass: clip(nd.className, 120),
            labelPreview: clip((nd.textContent || "").replace(/\s+/g, " ").trim(), 100),
            bounds: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) },
            handleCount: nd.querySelectorAll(".react-flow__handle, [data-handleid], [data-handlepos]").length,
            props: rk.props && nd[rk.props] ? serializeState(nd[rk.props], 2) : undefined
          });
        }
        var vp = document.querySelector(".react-flow__viewport");
        report.nodeGraphWorkflow = {
          engine: rfContainer ? "React Flow / XYFlow" : "Custom DOM Node Graph",
          totalVisibleNodes: rfNodes.length,
          totalVisibleEdges: rfEdges.length,
          viewportTransform: vp ? getComputedStyle(vp).transform : null,
          nodesSample: sampledNodes
        };
      }
    } catch (_) {}

    // 4. Konva / Fabric / 2D Canvas / Three.js / WebGL Stages
    try {
      if (window.Konva && Array.isArray(window.Konva.stages) && window.Konva.stages.length > 0) {
        report.detectedArchetypes.push("Konva 2D Layered Canvas Editor");
        window.Konva.stages.slice(0, 3).forEach(function (st) {
          report.canvasAndSceneEngines.push({
            engine: "Konva.js",
            width: st.width && st.width(),
            height: st.height && st.height(),
            layerCount: st.getLayers ? st.getLayers().length : 0,
            stageTreeJsonPreview: typeof st.toJSON === "function" ? clip(st.toJSON(), 5000) : undefined
          });
        });
      }
      if (window.fabric && window.fabric.Canvas) {
        report.detectedArchetypes.push("Fabric.js Object Canvas Editor");
      }
      Array.from(document.querySelectorAll("canvas")).forEach(function (cv) {
        if (report.canvasAndSceneEngines.length >= 12) return;
        var rect = cv.getBoundingClientRect();
        if (rect.width < 16 && rect.height < 16) return;
        var glMeta = REGISTRY.webglContexts.get(cv);
        var c2dMeta = REGISTRY.canvas2dProfiles.get(cv);
        if (glMeta || c2dMeta || rect.width >= 180) {
          if (report.detectedArchetypes.indexOf("Interactive Canvas / WebGL Stage") === -1) {
            report.detectedArchetypes.push("Interactive Canvas / WebGL Stage");
          }
          report.canvasAndSceneEngines.push({
            selector: getSelector(cv),
            pixelSize: { width: cv.width, height: cv.height },
            cssBounds: { width: Math.round(rect.width), height: Math.round(rect.height) },
            contextType: glMeta ? glMeta.contextType : c2dMeta ? "2d" : "canvas",
            canvas2dProfile: c2dMeta || undefined,
            webglShaders: glMeta && glMeta.shaders.length ? glMeta.shaders : undefined
          });
        }
      });
    } catch (_) {}

    // 5. Monaco / CodeMirror / ProseMirror / Lexical Editors
    try {
      if (window.monaco && window.monaco.editor && typeof window.monaco.editor.getModels === "function") {
        var models = window.monaco.editor.getModels();
        report.detectedArchetypes.push("Monaco Code Editor");
        report.codeAndRichTextEditors.push({
          engine: "Monaco Editor",
          modelCount: models.length,
          models: models.slice(0, 6).map(function (m) {
            return {
              language: typeof m.getLanguageId === "function" ? m.getLanguageId() : undefined,
              lineCount: typeof m.getLineCount === "function" ? m.getLineCount() : undefined,
              sampleValue: typeof m.getValue === "function" ? clip(m.getValue(), 600) : undefined
            };
          })
        });
      }
      var cm6 = document.querySelector(".cm-editor .cm-content");
      if (cm6) {
        report.detectedArchetypes.push("CodeMirror 6 Editor");
        report.codeAndRichTextEditors.push({ engine: "CodeMirror 6", selector: getSelector(cm6.closest(".cm-editor") || cm6) });
      }
      var pm = document.querySelector(".ProseMirror");
      if (pm) {
        report.detectedArchetypes.push("ProseMirror / TipTap Rich-Text Editor");
        report.codeAndRichTextEditors.push({ engine: "ProseMirror / TipTap", selector: getSelector(pm) });
      }
      var lex = document.querySelector("[data-lexical-editor='true']");
      if (lex) {
        report.detectedArchetypes.push("Lexical Rich-Text Editor");
        report.codeAndRichTextEditors.push({ engine: "Lexical", selector: getSelector(lex) });
      }
    } catch (_) {}

    // 6. Visual Design / Webflow / Framer / Studio DOM Editor
    try {
      var iframes = Array.from(document.querySelectorAll("iframe")).filter(function (f) {
        var r = f.getBoundingClientRect();
        return r.width > 200 && r.height > 150;
      });
      var undoBtn = document.querySelector('[aria-label*="Undo" i], [title*="Undo" i], #undo, [data-action="undo"]');
      var asides = document.querySelectorAll("aside, [role='complementary'], [class*='inspector' i], [class*='sidebar' i], [class*='panel' i]");
      if (iframes.length > 0 || (undoBtn && asides.length >= 1) || asides.length >= 2) {
        if (report.detectedArchetypes.indexOf("Visual Design / Multi-Panel Workbench Studio") === -1) {
          report.detectedArchetypes.push("Visual Design / Multi-Panel Workbench Studio");
        }
        report.visualStageAndInspector = {
          hasUndoRedoToolbar: Boolean(undoBtn),
          inspectorAndSidePanelCount: asides.length,
          stageIframes: iframes.slice(0, 3).map(function (f) {
            var r = f.getBoundingClientRect();
            var accessible = false;
            var innerNodes = 0;
            try {
              if (f.contentDocument) {
                accessible = true;
                innerNodes = f.contentDocument.querySelectorAll("*").length;
              }
            } catch (_) {}
            return {
              selector: getSelector(f),
              src: f.getAttribute("src") || (f.hasAttribute("srcdoc") ? "[inline srcdoc sandbox]" : "about:blank"),
              bounds: { width: Math.round(r.width), height: Math.round(r.height) },
              sameOriginAccessible: accessible,
              innerElementCount: innerNodes || undefined
            };
          })
        };
      }
    } catch (_) {}

    // 7. Agentic / Streaming Workspace
    try {
      var chatComposer = document.querySelector(
        'textarea[placeholder*="Ask" i], textarea[placeholder*="Prompt" i], textarea[placeholder*="Message" i], [contenteditable="true"][aria-label*="prompt" i]'
      );
      var term = document.querySelector(".xterm, [class*='terminal' i], [class*='artifact' i]");
      if (chatComposer && (term || REGISTRY.sseLog.length > 0 || REGISTRY.wsLog.length > 0)) {
        report.detectedArchetypes.push("Agentic / Streaming AI Workspace");
        report.agenticStreamingUi = {
          composerSelector: getSelector(chatComposer),
          hasTerminalOrArtifactPane: Boolean(term),
          sseStreamCount: REGISTRY.sseLog.length,
          wsFrameCount: REGISTRY.wsLog.length
        };
      }
    } catch (_) {}

    if (report.detectedArchetypes.length === 0) {
      report.detectedArchetypes.push("Interactive SaaS Dashboard / Web Application");
    }

    return report;
  }

  // ---------------------------------------------------------------------------
  // Full Application Event Wiring, Property-Editor Matrix & Handler Harvester
  // ---------------------------------------------------------------------------
  function inspectAppLogic(scopeRoot) {
    var rootEl = scopeRoot && scopeRoot.nodeType === 1 ? scopeRoot : document.body || document.documentElement;
    var budget = 320000; // Expanded 320 KB handler source budget for massive Webflow-scale apps!
    var functions = [];
    var fnIdBySource = new Map();
    var bindingsByKey = new Map();

    function registerFn(fn, maxLen) {
      if (budget <= 0) return null;
      var info = rawFnSource(fn, maxLen || 7500);
      if (!info) return null;
      if (/gtag|dataLayer|hotjar|intercom|fbq\(|googletag|REACT_DEVTOOLS/i.test(info.src)) return null;
      var existing = fnIdBySource.get(info.src);
      if (existing) return existing;
      var id = "F" + (functions.length + 1);
      fnIdBySource.set(info.src, id);
      functions.push({
        id: id,
        name: info.name || undefined,
        source: info.src,
        needle: info.needle,
        length: info.length
      });
      budget -= info.src.length;
      return id;
    }

    function bind(fn, how, eventName, scope, targetLabel) {
      var id = registerFn(fn, scope === "element" ? 7500 : 5000);
      if (!id) return;
      var key = id + "|" + how + "|" + eventName + "|" + scope;
      var entry = bindingsByKey.get(key);
      if (!entry) {
        entry = { fn: id, how: how, event: eventName, scope: scope, targets: [], targetCount: 0 };
        bindingsByKey.set(key, entry);
      }
      entry.targetCount++;
      if (entry.targets.length < 20 && entry.targets.indexOf(targetLabel) === -1) entry.targets.push(targetLabel);
    }

    var allNodes = [rootEl].concat(Array.prototype.slice.call(rootEl.querySelectorAll("*"), 0, 2200));
    var onProps = ["onclick", "ondblclick", "oninput", "onchange", "onkeydown", "onsubmit", "onpointerdown", "onmousedown", "onwheel", "ondrop", "onpaste"];

    function scanTarget(target, scope, label) {
      var list = REGISTRY.logicListeners.get(target);
      if (list) {
        for (var i = 0; i < list.length; i++) bind(list[i].fn, "addEventListener", list[i].type, scope, label);
      }
    }

    for (var i = 0; i < allNodes.length; i++) {
      var el = allNodes[i];
      if (el.id === "__exactapp-host" || (el.closest && el.closest("#__exactapp-host"))) continue;
      var label = getSelector(el);
      scanTarget(el, "element", label);

      for (var p = 0; p < onProps.length; p++) {
        try {
          if (typeof el[onProps[p]] === "function") bind(el[onProps[p]], "DOM property", onProps[p].slice(2), "element", label);
        } catch (_) {}
      }

      try {
        var rk = reactKeysOf(el);
        if (rk.props && el[rk.props]) {
          var rp = el[rk.props];
          Object.keys(rp).forEach(function (k) {
            if (/^on[A-Z]/.test(k) && typeof rp[k] === "function") bind(rp[k], "React JSX prop", k, "element", label);
          });
        }
        if (el._vei) {
          Object.keys(el._vei).forEach(function (k) {
            var inv = el._vei[k];
            var v = inv && inv.value;
            (Array.isArray(v) ? v : [v]).forEach(function (fn) {
              if (typeof fn === "function") bind(fn, "Vue @event", k, "element", label);
            });
          });
        }
      } catch (_) {}
    }

    scanTarget(document, "document", "document");
    scanTarget(window, "window", "window");

    // Extract Property-Editor / Inspector Control Bindings!
    var propertyEditorMatrix = inspectPropertyEditorBindings(registerFn);

    // Global application state & helpers on window
    var globalState = [];
    var globalHelpers = [];
    var NON_APP_WIN = new Set([
      "window", "self", "top", "parent", "frames", "globalThis", "document", "location", "history",
      "navigator", "screen", "performance", "console", "localStorage", "sessionStorage", "indexedDB",
      "crypto", "caches", "cookieStore", "visualViewport", "styleMedia", "customElements", "speechSynthesis",
      "chrome", "__ExactApp", "__ExactAppMainRegistry", "__ExactAppPageBridgeV1Installed", "__ExactAppPageBridgeV2Installed",
      "__ExactMotion", "__ExactMotionMainRegistry", "__ExactMotionPageBridgeV3Installed"
    ]);
    try {
      var ownWin = Object.getOwnPropertyNames(window);
      for (var w = 0; w < ownWin.length && (globalState.length < 36 || globalHelpers.length < 55); w++) {
        var name = ownWin[w];
        if (NON_APP_WIN.has(name) || /^(?:webkit|moz|ms|on[a-z]|HTML|SVG|WebGL|CSS|RTC|IDB|Audio|Media|Performance|Intersection|Mutation|Resize)/.test(name)) continue;
        var desc = Object.getOwnPropertyDescriptor(window, name);
        if (!desc || !("value" in desc)) continue;
        var val = desc.value;
        if (val === null || val === undefined || val === window || val === document) continue;
        if (typeof val === "function") {
          var info = rawFnSource(val, 5000);
          if (info && globalHelpers.length < 55) {
            var hid = registerFn(val, 5000);
            if (hid) globalHelpers.push({ name: name, fn: hid });
          }
        } else if (typeof val === "object" && !(val instanceof Node) && !(val instanceof Window)) {
          if (name.indexOf("__") === 0 && name !== "__INITIAL_STATE__" && name !== "__PRELOADED_STATE__") continue;
          var ser = serializeState(val, 2);
          if (ser && Object.keys(ser).length > 0 && globalState.length < 36) {
            globalState.push({ name: name, value: ser });
          }
        }
      }
    } catch (_) {}

    var clientStorageSnapshot = { localStorageKeys: [], sessionStorageKeys: [], visibleCookieNames: [] };
    try {
      for (var li = 0; li < localStorage.length && clientStorageSnapshot.localStorageKeys.length < 48; li++) {
        var lk = localStorage.key(li);
        if (!lk || lk.indexOf("__ea_") === 0 || lk.indexOf("__em_") === 0) continue;
        clientStorageSnapshot.localStorageKeys.push({
          key: lk,
          valueSample: SENSITIVE_KEY_RE.test(lk) ? "<REDACTED>" : scrubSecrets(localStorage.getItem(lk) || "", 500)
        });
      }
      for (var si = 0; si < sessionStorage.length && clientStorageSnapshot.sessionStorageKeys.length < 32; si++) {
        var sk = sessionStorage.key(si);
        if (!sk) continue;
        clientStorageSnapshot.sessionStorageKeys.push({
          key: sk,
          valueSample: SENSITIVE_KEY_RE.test(sk) ? "<REDACTED>" : scrubSecrets(sessionStorage.getItem(sk) || "", 400)
        });
      }
      if (document.cookie) {
        clientStorageSnapshot.visibleCookieNames = document.cookie
          .split(";")
          .map(function (c) { var eq = c.indexOf("="); return eq > 0 ? c.slice(0, eq).trim() : ""; })
          .filter(Boolean)
          .slice(0, 28);
      }
    } catch (_) {}

    return {
      functions: functions,
      bindings: Array.from(bindingsByKey.values()),
      propertyEditorMatrix: propertyEditorMatrix,
      keyboardShortcuts: REGISTRY.keyboardShortcuts.slice(),
      globalListeners: REGISTRY.globalListeners.slice(0, 60),
      rafLoops: Array.from(REGISTRY.rafCallbacks.values()),
      globalHelpers: globalHelpers,
      globalState: globalState,
      clientStorageSnapshot: clientStorageSnapshot
    };
  }

  function inspectMotionEngines() {
    var out = { detectedLibraries: [], gsapScrollTriggers: [], gsapActiveTweensCount: 0, smoothScroll: "native" };
    try {
      var gsap = window.gsap || (window.GreenSockGlobals && window.GreenSockGlobals.gsap);
      if (gsap) {
        out.detectedLibraries.push("GSAP " + (gsap.version || "3.x"));
        if (gsap.globalTimeline && typeof gsap.globalTimeline.getChildren === "function") {
          out.gsapActiveTweensCount = gsap.globalTimeline.getChildren(true, true, false).length;
        }
        var ST = window.ScrollTrigger || (gsap.core && gsap.core.globals && gsap.core.globals().ScrollTrigger);
        if (ST && typeof ST.getAll === "function") {
          out.detectedLibraries.push("ScrollTrigger");
          ST.getAll().slice(0, 24).forEach(function (st) {
            var vars = st.vars || {};
            out.gsapScrollTriggers.push({
              trigger: st.trigger ? getSelector(st.trigger) : null,
              pin: Boolean(st.pin),
              scrub: vars.scrub !== undefined ? vars.scrub : false,
              start: String(vars.start || st.start || ""),
              end: String(vars.end || st.end || "")
            });
          });
        }
      }
      if (window.Lenis || document.documentElement.classList.contains("lenis")) {
        out.detectedLibraries.push("Lenis Smooth Scroll");
        out.smoothScroll = "lenis";
      }
      if (window.Motion || document.querySelector("[data-framer-appear-id], [data-projection-id]")) {
        out.detectedLibraries.push("Framer Motion");
      }
    } catch (_) {}
    return out;
  }

  // ---------------------------------------------------------------------------
  // Isolated <-> MAIN World CustomEvent Bridge (with Live State-Diff Support!)
  // ---------------------------------------------------------------------------
  function parseDetail(ev) {
    var d = ev && ev.detail;
    if (typeof d === "string") {
      try { return JSON.parse(d) || {}; } catch (_) { return {}; }
    }
    return d || {};
  }

  window.addEventListener("__exactapp_bridge_req__", function (ev) {
    var req = parseDetail(ev);
    var requestId = req.requestId || "default";
    var op = req.op || "full_snapshot";

    var payload = {
      requestId: requestId,
      ok: true,
      bridgeVersion: "2.0.0",
      url: location.href,
      pathname: location.pathname + location.search + location.hash
    };

    try {
      var scopeEl = null;
      if (req.scopeSelector) {
        try { scopeEl = document.querySelector(req.scopeSelector); } catch (_) {}
      }

      if (op === "quick_delta") {
        var fwStores = inspectStateStoresAndFrameworkTree(scopeEl);
        payload.frameworkAndStores = fwStores;
        payload.stateDiffs = computeStateDiffAgainstPrevious(fwStores);
        payload.archetypes = inspectEditorCanvasAndWorkbenchArchetypes();
        payload.effects = LIVE_SESSION.effectsQueue.splice(0, LIVE_SESSION.effectsQueue.length);
        payload.networkLog = REGISTRY.networkLog.slice();
        payload.wsLog = REGISTRY.wsLog.slice();
        payload.sseLog = REGISTRY.sseLog.slice();
      } else {
        var fullStores = inspectStateStoresAndFrameworkTree(scopeEl);
        payload.metaFramework = inspectMetaFrameworkAndBundles();
        payload.frameworkAndStores = fullStores;
        payload.stateDiffs = computeStateDiffAgainstPrevious(fullStores);
        payload.archetypes = inspectEditorCanvasAndWorkbenchArchetypes();
        payload.appLogic = inspectAppLogic(scopeEl);
        payload.motionEngines = inspectMotionEngines();
        payload.networkLog = REGISTRY.networkLog.slice();
        payload.wsLog = REGISTRY.wsLog.slice();
        payload.sseLog = REGISTRY.sseLog.slice();
        payload.storageOps = REGISTRY.storageOps.slice();
        payload.navigationLog = REGISTRY.navigationLog.slice();
        payload.effects = LIVE_SESSION.effectsQueue.splice(0, LIVE_SESSION.effectsQueue.length);
      }
    } catch (err) {
      payload.ok = false;
      payload.error = String(err && err.message ? err.message : err);
    }

    window.dispatchEvent(new CustomEvent("__exactapp_bridge_res__", { detail: JSON.stringify(payload) }));
  });
})();
