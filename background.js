// ExactApp Cloner v1.0 — Manifest V3 Background Service Worker & CDP Deep Reverse-Engineering Engine
//
// Responsibilities:
// 1. Dynamic injection into already-open logged-in web app tabs (MAIN world + ISOLATED world).
// 2. Optional Chrome DevTools Protocol (`chrome.debugger` 1.3) deep harvester:
//    - Network request/response bodies (REST, GraphQL, Next.js RSC Flight, Server Actions, tRPC)
//    - Bidirectional WebSocket frames (multiplayer canvas sync, CRDTs, agentic streams)
//    - Server-Sent Events (SSE / EventSource token & tool-call streams)
//    - V8 Debugger parsed script inventory & on-demand script source retrieval
//    - IndexedDB schema & sample object-store inspector for local-first web apps
//    (Automatically falls back cleanly to `pageBridge.js` MAIN-world interceptors if DevTools is open.)
// 3. Cross-origin bundle, lazy-chunk & SourceMap fetcher (with automatic credential & secret redaction).
// 4. Multi-page session continuity across SPA and MPA navigations + Full-Tab Clone Studio launcher.

var CONTENT_FILES = [
  "earlyGuard.js",
  "vendor/acorn.js",
  "vendor/acorn-walk.js",
  "hudStyles.js",
  "astBundleAnalyzer.js",
  "protocolSynthesizer.js",
  "uiDesignAndMotionAnalyzer.js",
  "explorationEngine.js",
  "dualPromptBuilder.js",
  "content.js"
];

var CDP_VERSION = "1.3";
var MAX_SCRIPT_BYTES = 8500000;
var MAX_TOTAL_SCRIPT_BYTES = 38000000;
var MAX_NETWORK_ENTRIES = 450;
var MAX_WS_FRAMES = 360;
var MAX_SSE_EVENTS = 280;
var MAX_BODY_CHARS = 22000;

// Per-tab CDP telemetry buffers: tabId -> session state
var TAB_CDP = new Map();
// Multi-page active session continuity keyed by tabId
var TAB_ACTIVE_SESSIONS = new Map();

var SENSITIVE_HEADER_RE = /^(authorization|cookie|set-cookie|x-api-key|api-key|x-auth-token|x-access-token|x-csrf-token|csrf-token|x-xsrf-token|proxy-authorization)$/i;
var SENSITIVE_KEY_RE = /(password|passwd|secret|private_?key|access_?token|refresh_?token|id_?token|api_?key|client_?secret|credit_?card|cvv|ssn|session_?token)/i;
var STATIC_ASSET_EXT_RE = /\.(?:png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|eot|mp4|webm|mp3|wav|ogg|pdf)(?:\?|$)/i;

function classifyAndRedactHeaders(headersObj) {
  if (!headersObj || typeof headersObj !== "object") return { headers: {}, authSignals: [] };
  var clean = {};
  var authSignals = [];
  var keys = Object.keys(headersObj);
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    var v = String(headersObj[k] === undefined ? "" : headersObj[k]);
    var lower = k.toLowerCase();
    if (lower === "authorization") {
      var scheme = v.split(/\s+/)[0] || "Token";
      var isJwt = /^Bearer\s+eyJ[A-Za-z0-9_-]+\./.test(v);
      authSignals.push(isJwt ? "Authorization: Bearer <JWT>" : "Authorization: " + scheme + " <REDACTED>");
      clean[k] = isJwt ? "Bearer <REDACTED_JWT>" : scheme + " <REDACTED>";
    } else if (lower === "cookie" || lower === "set-cookie") {
      var cookieNames = v
        .split(";")
        .map(function (part) {
          var eq = part.indexOf("=");
          return eq > 0 ? part.slice(0, eq).trim() : "";
        })
        .filter(Boolean)
        .slice(0, 12);
      authSignals.push("Cookie Session (" + (cookieNames.join(", ") || "present") + ")");
      clean[k] = cookieNames.map(function (cn) { return cn + "=<REDACTED>"; }).join("; ");
    } else if (SENSITIVE_HEADER_RE.test(k)) {
      authSignals.push("Header `" + k + "`");
      clean[k] = "<REDACTED>";
    } else if (
      /^(content-type|accept|next-action|next-router-state-tree|rsc|x-trpc-source|apollographql-client-name|x-requested-with|x-workspace-id|x-org-id|x-project-id|x-client-version|graphql-operation-name)$/i.test(
        k
      ) ||
      lower.indexOf("x-") === 0
    ) {
      clean[k] = v.length > 260 ? v.slice(0, 260) + "…" : v;
    }
  }
  return { headers: clean, authSignals: authSignals };
}

function redactSensitiveJsonString(rawText, maxChars) {
  if (!rawText || typeof rawText !== "string") return "";
  var limit = maxChars || MAX_BODY_CHARS;
  var clipped = rawText.length > limit ? rawText.slice(0, limit) : rawText;
  // Redact obvious Bearer JWTs and sk-/pk_/ghp_ tokens inside bodies
  clipped = clipped
    .replace(/Bearer\s+eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "Bearer <REDACTED_JWT>")
    .replace(/\b(eyJ[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{12,})\b/g, "<REDACTED_JWT>")
    .replace(/\b(sk-[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{20,}|xox[baprs]-[A-Za-z0-9-]{16,})\b/g, "<REDACTED_SECRET>");
  try {
    if ((clipped[0] === "{" || clipped[0] === "[") && rawText.length <= limit) {
      var parsed = JSON.parse(clipped);
      var scrubbed = scrubObjectSecrets(parsed, 0);
      return JSON.stringify(scrubbed);
    }
  } catch (_) {}
  return rawText.length > limit ? clipped + "\n/* ...truncated (" + rawText.length + " chars total)... */" : clipped;
}

function scrubObjectSecrets(val, depth) {
  if (depth > 7 || val === null || val === undefined) return val;
  if (Array.isArray(val)) {
    return val.slice(0, 40).map(function (item) {
      return scrubObjectSecrets(item, depth + 1);
    });
  }
  if (typeof val === "object") {
    var out = {};
    var keys = Object.keys(val);
    for (var i = 0; i < keys.length && i < 80; i++) {
      var k = keys[i];
      if (SENSITIVE_KEY_RE.test(k) && typeof val[k] === "string" && val[k].length > 0) {
        out[k] = "<REDACTED_" + k.toUpperCase() + ">";
      } else {
        out[k] = scrubObjectSecrets(val[k], depth + 1);
      }
    }
    return out;
  }
  return val;
}

function createTabCdpRecord(tabId) {
  return {
    tabId: tabId,
    attached: false,
    attachError: null,
    attachedAt: Date.now(),
    pendingRequests: new Map(), // requestId -> partial network entry
    networkEntries: [],
    webSockets: new Map(), // requestId -> { url, createdAt }
    wsFrames: [],
    sseEvents: [],
    parsedScripts: new Map(), // scriptId -> { scriptId, url, sourceMapURL, length }
    authMechanisms: new Set()
  };
}

function cdpSend(tabId, method, params) {
  return new Promise(function (resolve) {
    try {
      chrome.debugger.sendCommand({ tabId: tabId }, method, params || {}, function (result) {
        if (chrome.runtime.lastError) {
          resolve({ __cdpError: chrome.runtime.lastError.message });
        } else {
          resolve(result || {});
        }
      });
    } catch (err) {
      resolve({ __cdpError: String(err) });
    }
  });
}

async function attachCdpToTab(tabId) {
  var rec = TAB_CDP.get(tabId);
  if (rec && rec.attached) {
    return { ok: true, attached: true, alreadyAttached: true };
  }
  if (!rec) {
    rec = createTabCdpRecord(tabId);
    TAB_CDP.set(tabId, rec);
  }

  var attachRes = await new Promise(function (resolve) {
    try {
      chrome.debugger.attach({ tabId: tabId }, CDP_VERSION, function () {
        if (chrome.runtime.lastError) {
          resolve({ ok: false, error: chrome.runtime.lastError.message });
        } else {
          resolve({ ok: true });
        }
      });
    } catch (err) {
      resolve({ ok: false, error: String(err) });
    }
  });

  if (!attachRes.ok) {
    rec.attached = false;
    rec.attachError = attachRes.error;
    return {
      ok: true,
      attached: false,
      fallback: "MAIN_WORLD_INTERCEPTOR",
      reason: attachRes.error
    };
  }

  rec.attached = true;
  rec.attachError = null;
  rec.attachedAt = Date.now();

  await cdpSend(tabId, "Network.enable", { maxPostDataSize: 65536 });
  await cdpSend(tabId, "Debugger.enable", {});
  await cdpSend(tabId, "IndexedDB.enable", {});
  await cdpSend(tabId, "Page.enable", {});

  return { ok: true, attached: true };
}

async function detachCdpFromTab(tabId) {
  var rec = TAB_CDP.get(tabId);
  if (!rec || !rec.attached) return { ok: true };
  rec.attached = false;
  return new Promise(function (resolve) {
    try {
      chrome.debugger.detach({ tabId: tabId }, function () {
        void chrome.runtime.lastError;
        resolve({ ok: true });
      });
    } catch (_) {
      resolve({ ok: true });
    }
  });
}

function shouldCaptureNetworkBody(url, mimeType, resourceType) {
  if (!url || /^data:|^chrome-extension:|^blob:/i.test(url)) return false;
  if (STATIC_ASSET_EXT_RE.test(url)) return false;
  var mime = String(mimeType || "").toLowerCase();
  var rType = String(resourceType || "").toLowerCase();
  if (rType === "image" || rType === "font" || rType === "media" || rType === "stylesheet") return false;
  if (
    mime.indexOf("json") !== -1 ||
    mime.indexOf("x-component") !== -1 ||
    mime.indexOf("graphql") !== -1 ||
    mime.indexOf("event-stream") !== -1 ||
    mime.indexOf("text/plain") !== -1 ||
    mime.indexOf("xml") !== -1 ||
    mime.indexOf("html") !== -1 ||
    rType === "xhr" ||
    rType === "fetch"
  ) {
    return true;
  }
  return false;
}

chrome.debugger.onEvent.addListener(function (source, method, params) {
  var tabId = source && source.tabId;
  if (!tabId) return;
  var rec = TAB_CDP.get(tabId);
  if (!rec) return;

  try {
    if (method === "Network.requestWillBeSent") {
      var req = params.request || {};
      var url = req.url || "";
      if (!url || STATIC_ASSET_EXT_RE.test(url) || /^chrome-extension:/i.test(url)) return;

      var hInfo = classifyAndRedactHeaders(req.headers || {});
      hInfo.authSignals.forEach(function (sig) {
        rec.authMechanisms.add(sig);
      });

      var initiatorUrl = null;
      if (params.initiator) {
        if (params.initiator.url) initiatorUrl = params.initiator.url;
        else if (
          params.initiator.stack &&
          params.initiator.stack.callFrames &&
          params.initiator.stack.callFrames[0]
        ) {
          initiatorUrl =
            params.initiator.stack.callFrames[0].url +
            ":" +
            params.initiator.stack.callFrames[0].lineNumber +
            " (" +
            (params.initiator.stack.callFrames[0].functionName || "anon") +
            ")";
        }
      }

      rec.pendingRequests.set(params.requestId, {
        requestId: params.requestId,
        url: url,
        method: String(req.method || "GET").toUpperCase(),
        resourceType: params.type || "Other",
        requestHeaders: hInfo.headers,
        authSignals: hInfo.authSignals,
        requestBody: req.postData ? redactSensitiveJsonString(req.postData, 10000) : null,
        initiator: initiatorUrl,
        documentURL: params.documentURL || "",
        startedAt: Date.now()
      });
      if (rec.pendingRequests.size > 500) {
        var oldestKey = rec.pendingRequests.keys().next().value;
        rec.pendingRequests.delete(oldestKey);
      }
    } else if (method === "Network.responseReceived") {
      var pending = rec.pendingRequests.get(params.requestId);
      var resp = params.response || {};
      if (!pending) {
        if (!resp.url || STATIC_ASSET_EXT_RE.test(resp.url)) return;
        pending = {
          requestId: params.requestId,
          url: resp.url,
          method: "GET",
          resourceType: params.type || "Other",
          requestHeaders: {},
          authSignals: [],
          requestBody: null,
          startedAt: Date.now()
        };
        rec.pendingRequests.set(params.requestId, pending);
      }
      pending.status = resp.status;
      pending.statusText = resp.statusText || "";
      pending.mimeType = resp.mimeType || "";
      pending.protocol = resp.protocol || "";
      var respH = classifyAndRedactHeaders(resp.headers || {});
      pending.responseHeaders = respH.headers;
      respH.authSignals.forEach(function (sig) {
        rec.authMechanisms.add(sig);
      });
    } else if (method === "Network.loadingFinished") {
      var entry = rec.pendingRequests.get(params.requestId);
      if (!entry) return;
      rec.pendingRequests.delete(params.requestId);
      entry.durationMs = Math.max(0, Date.now() - (entry.startedAt || Date.now()));
      entry.encodedDataLength = params.encodedDataLength || 0;

      // Keep API, RPC, RSC, GraphQL, Fetch, XHR, and main Document responses
      var isApiRelevant =
        entry.resourceType === "XHR" ||
        entry.resourceType === "Fetch" ||
        /\/api\/|\/graphql|\/trpc|\/rpc|\/v\d+\/|_rsc=|next-action/i.test(entry.url) ||
        (entry.requestHeaders && (entry.requestHeaders["Next-Action"] || entry.requestHeaders["next-action"] || entry.requestHeaders["RSC"] || entry.requestHeaders["rsc"]));

      if (!isApiRelevant && entry.resourceType === "Script") {
        return; // Scripts are tracked separately via Debugger.scriptParsed & bundle analyzer
      }

      if (shouldCaptureNetworkBody(entry.url, entry.mimeType, entry.resourceType)) {
        cdpSend(tabId, "Network.getResponseBody", { requestId: params.requestId }).then(function (bodyRes) {
          if (bodyRes && !bodyRes.__cdpError && typeof bodyRes.body === "string") {
            var decoded = bodyRes.body;
            if (bodyRes.base64Encoded) {
              try {
                decoded = atob(bodyRes.body);
              } catch (_) {
                decoded = "[base64 binary payload: " + bodyRes.body.length + " chars]";
              }
            }
            entry.responseBody = redactSensitiveJsonString(decoded, MAX_BODY_CHARS);
          }
          if (rec.networkEntries.length < MAX_NETWORK_ENTRIES) {
            rec.networkEntries.push(entry);
          } else {
            rec.networkEntries.shift();
            rec.networkEntries.push(entry);
          }
        });
      } else if (isApiRelevant) {
        if (rec.networkEntries.length >= MAX_NETWORK_ENTRIES) rec.networkEntries.shift();
        rec.networkEntries.push(entry);
      }
    } else if (method === "Network.webSocketCreated") {
      rec.webSockets.set(params.requestId, {
        requestId: params.requestId,
        url: params.url,
        createdAt: Date.now()
      });
    } else if (method === "Network.webSocketFrameSent" || method === "Network.webSocketFrameReceived") {
      var wsMeta = rec.webSockets.get(params.requestId);
      var payloadData = params.response && params.response.payloadData ? String(params.response.payloadData) : "";
      if (!payloadData) return;
      if (rec.wsFrames.length >= MAX_WS_FRAMES) rec.wsFrames.shift();
      rec.wsFrames.push({
        url: (wsMeta && wsMeta.url) || "ws://unknown",
        direction: method === "Network.webSocketFrameSent" ? "client->server" : "server->client",
        opcode: params.response ? params.response.opcode : 1,
        payload: redactSensitiveJsonString(payloadData, 4500),
        timestamp: Date.now()
      });
    } else if (method === "Network.eventSourceMessageReceived") {
      var pendingSse = rec.pendingRequests.get(params.requestId);
      if (rec.sseEvents.length >= MAX_SSE_EVENTS) rec.sseEvents.shift();
      rec.sseEvents.push({
        url: (pendingSse && pendingSse.url) || "sse://stream",
        eventName: params.eventName || "message",
        eventId: params.eventId || "",
        data: redactSensitiveJsonString(String(params.data || ""), 4500),
        timestamp: Date.now()
      });
    } else if (method === "Debugger.scriptParsed") {
      var sUrl = params.url || "";
      if (!sUrl || /^chrome-extension:|^devtools:/i.test(sUrl)) return;
      if (rec.parsedScripts.size < 260) {
        rec.parsedScripts.set(params.scriptId, {
          scriptId: params.scriptId,
          url: sUrl,
          sourceMapURL: params.sourceMapURL || "",
          length: params.length || 0,
          isModule: Boolean(params.isModule)
        });
      }
    }
  } catch (_) {}
});

chrome.debugger.onDetach.addListener(function (source, reason) {
  var tabId = source && source.tabId;
  if (!tabId) return;
  var rec = TAB_CDP.get(tabId);
  if (rec) {
    rec.attached = false;
    rec.attachError = "Detached: " + reason;
  }
});

chrome.tabs.onRemoved.addListener(function (tabId) {
  TAB_CDP.delete(tabId);
  TAB_ACTIVE_SESSIONS.delete(tabId);
});

// Inspect IndexedDB schema and sample rows via CDP for local-first web apps
async function inspectIndexedDbViaCdp(tabId, securityOrigin) {
  var rec = TAB_CDP.get(tabId);
  if (!rec || !rec.attached || !securityOrigin || !/^https?:/i.test(securityOrigin)) {
    return [];
  }
  var namesRes = await cdpSend(tabId, "IndexedDB.requestDatabaseNames", {
    securityOrigin: securityOrigin
  });
  if (!namesRes || namesRes.__cdpError || !Array.isArray(namesRes.databaseNames)) {
    return [];
  }
  var databases = [];
  var dbList = namesRes.databaseNames.slice(0, 8);
  for (var i = 0; i < dbList.length; i++) {
    var dbName = dbList[i];
    var dbRes = await cdpSend(tabId, "IndexedDB.requestDatabase", {
      securityOrigin: securityOrigin,
      databaseName: dbName
    });
    if (!dbRes || dbRes.__cdpError || !dbRes.databaseWithObjectStores) continue;
    var dbObj = dbRes.databaseWithObjectStores;
    var storesOut = [];
    var stores = (dbObj.objectStores || []).slice(0, 14);
    for (var s = 0; s < stores.length; s++) {
      var st = stores[s];
      var sampleRecords = [];
      var dataRes = await cdpSend(tabId, "IndexedDB.requestData", {
        securityOrigin: securityOrigin,
        databaseName: dbName,
        objectStoreName: st.name,
        indexName: "",
        skipCount: 0,
        pageSize: 4
      });
      if (dataRes && !dataRes.__cdpError && Array.isArray(dataRes.objectStoreDataEntries)) {
        for (var e = 0; e < dataRes.objectStoreDataEntries.length; e++) {
          var entry = dataRes.objectStoreDataEntries[e];
          var keyPreview = entry.key && entry.key.value !== undefined ? entry.key.value : entry.primaryKey && entry.primaryKey.value;
          var valPreview = entry.value && entry.value.unserializableValue
            ? entry.value.unserializableValue
            : entry.value && entry.value.value !== undefined
            ? entry.value.value
            : entry.value && entry.value.description
            ? entry.value.description
            : null;
          sampleRecords.push({
            key: keyPreview,
            valuePreview: typeof valPreview === "string" ? redactSensitiveJsonString(valPreview, 650) : valPreview
          });
        }
      }
      storesOut.push({
        name: st.name,
        autoIncrement: Boolean(st.autoIncrement),
        keyPath: st.keyPath || null,
        indexes: (st.indexes || []).map(function (idx) {
          return {
            name: idx.name,
            keyPath: idx.keyPath,
            unique: Boolean(idx.unique),
            multiEntry: Boolean(idx.multiEntry)
          };
        }),
        sampleRecords: sampleRecords
      });
    }
    databases.push({
      name: dbObj.name,
      version: dbObj.version,
      objectStores: storesOut
    });
  }
  return databases;
}

// Fetch external / lazy-loaded script text (supports authenticated same-origin lazy chunks + cross-origin CDNs)
function fetchTextResource(url, tabOrigin, maxBytes, timeoutMs) {
  var isSameOrigin = false;
  try {
    isSameOrigin = Boolean(tabOrigin && new URL(url).origin === tabOrigin);
  } catch (_) {}

  function attempt(credsMode) {
    var controller = new AbortController();
    var timer = setTimeout(function () {
      controller.abort();
    }, timeoutMs || 7500);
    return fetch(url, {
      credentials: credsMode,
      cache: "force-cache",
      signal: controller.signal
    })
      .then(function (res) {
        clearTimeout(timer);
        return res.ok ? res.text() : "";
      })
      .catch(function () {
        clearTimeout(timer);
        return "";
      });
  }

  var firstCreds = isSameOrigin ? "include" : "omit";
  return attempt(firstCreds).then(function (text) {
    if (!text && firstCreds === "include") {
      return attempt("omit");
    }
    return text;
  }).then(function (text) {
    if (!text || text.length > (maxBytes || MAX_SCRIPT_BYTES)) return "";
    return text;
  });
}

async function fetchScriptSourcesBatch(urls, tabOrigin, tabId) {
  var list = (Array.isArray(urls) ? urls : [])
    .filter(function (u) {
      return typeof u === "string" && /^https?:\/\//i.test(u);
    })
    .slice(0, 95);

  var rec = tabId ? TAB_CDP.get(tabId) : null;
  var cdpScriptByUrl = new Map();
  if (rec && rec.attached) {
    rec.parsedScripts.forEach(function (meta) {
      if (meta.url && !cdpScriptByUrl.has(meta.url)) {
        cdpScriptByUrl.set(meta.url, meta.scriptId);
      }
    });
  }

  var sources = [];
  var totalBytes = 0;

  var results = await Promise.all(
    list.map(async function (url) {
      // 1. Prefer V8 in-memory script source via CDP when available (zero network request, works on dynamic chunks!)
      if (cdpScriptByUrl.has(url)) {
        var sRes = await cdpSend(tabId, "Debugger.getScriptSource", {
          scriptId: cdpScriptByUrl.get(url)
        });
        if (sRes && !sRes.__cdpError && sRes.scriptSource && sRes.scriptSource.length <= MAX_SCRIPT_BYTES) {
          return { url: url, text: sRes.scriptSource, via: "cdp-v8" };
        }
      }
      // 2. Fetch via Service Worker host permissions
      var txt = await fetchTextResource(url, tabOrigin, MAX_SCRIPT_BYTES, 7500);
      return txt ? { url: url, text: txt, via: "sw-fetch" } : null;
    })
  );

  for (var i = 0; i < results.length; i++) {
    var item = results[i];
    if (!item || !item.text) continue;
    if (totalBytes + item.text.length > MAX_TOTAL_SCRIPT_BYTES) continue;
    totalBytes += item.text.length;
    sources.push(item);
  }
  return sources;
}

// Recover original directory tree & key module sources when SourceMaps (.map) are exposed (`unmapjs` style)
async function fetchSourceMapTrees(candidates, tabOrigin) {
  var list = (Array.isArray(candidates) ? candidates : []).slice(0, 16);
  var recoveredFiles = [];
  var keyModuleSources = [];
  var seenPaths = new Set();

  await Promise.all(
    list.map(async function (cand) {
      if (!cand || !cand.mapUrl || !/^https?:\/\//i.test(cand.mapUrl)) return;
      var raw = await fetchTextResource(cand.mapUrl, tabOrigin, 8500000, 4500);
      if (!raw || raw[0] !== "{") return;
      try {
        var mapJson = JSON.parse(raw);
        var srcs = Array.isArray(mapJson.sources) ? mapJson.sources : [];
        var contents = Array.isArray(mapJson.sourcesContent) ? mapJson.sourcesContent : [];
        for (var i = 0; i < srcs.length; i++) {
          var p = String(srcs[i] || "")
            .replace(/^webpack:\/\/\/?(?:_N_E\/)?/, "")
            .replace(/^\.\.\//g, "");
          if (!p || /node_modules|webpack\/bootstrap|vite\/preload/i.test(p)) continue;
          if (!seenPaths.has(p) && recoveredFiles.length < 320) {
            seenPaths.add(p);
            recoveredFiles.push(p);
          }
          if (
            contents[i] &&
            typeof contents[i] === "string" &&
            keyModuleSources.length < 18 &&
            /(?:store|slice|api|schema|action|canvas|editor|workflow|agent|auth|router|hook|service)/i.test(p)
          ) {
            keyModuleSources.push({
              path: p,
              bundle: cand.scriptUrl || "",
              source: redactSensitiveJsonString(contents[i], 6500)
            });
          }
        }
      } catch (_) {}
    })
  );

  return {
    recoveredFilePaths: recoveredFiles,
    recoveredKeyModules: keyModuleSources
  };
}

function isInjectableUrl(url) {
  if (!url || typeof url !== "string") return false;
  if (
    url.indexOf("chrome://") === 0 ||
    url.indexOf("chrome-extension://") === 0 ||
    url.indexOf("edge://") === 0 ||
    url.indexOf("about:") === 0 ||
    url.indexOf("https://chrome.google.com/webstore") === 0 ||
    url.indexOf("https://chromewebstore.google.com") === 0
  ) {
    return false;
  }
  return true;
}

function sendTabMessagePromise(tabId, payload) {
  return new Promise(function (resolve) {
    try {
      chrome.tabs.sendMessage(tabId, payload, function (resp) {
        if (chrome.runtime.lastError) {
          resolve({ __error: chrome.runtime.lastError.message });
        } else {
          resolve(resp || { ok: true });
        }
      });
    } catch (err) {
      resolve({ __error: String(err) });
    }
  });
}

async function ensureAndSendToTab(tabId, tabUrl, payload) {
  if (!isInjectableUrl(tabUrl)) {
    return {
      ok: false,
      error: "Browser internal pages (chrome:// or Chrome Web Store) cannot be analyzed. Switch to your logged-in http/https web app tab."
    };
  }

  var ping = await sendTabMessagePromise(tabId, { type: "PING" });
  if (ping && ping.__error) {
    try {
      await chrome.scripting
        .executeScript({
          target: { tabId: tabId },
          world: "MAIN",
          files: ["pageBridge.js"]
        })
        .catch(function () {});

      await chrome.scripting.executeScript({
        target: { tabId: tabId },
        files: CONTENT_FILES
      });
    } catch (injectErr) {
      return {
        ok: false,
        error:
          "Could not inject ExactApp Cloner scripts into this tab: " +
          (injectErr && injectErr.message ? injectErr.message : String(injectErr))
      };
    }
  }

  var res = await sendTabMessagePromise(tabId, payload);
  if (res && res.__error) {
    return { ok: false, error: res.__error };
  }
  return res;
}

function updateBadge(tabId, stateName, viewCount) {
  if (!tabId) return;
  if (stateName === "ANALYZING") {
    chrome.action.setBadgeText({ tabId: tabId, text: viewCount > 0 ? viewCount + "V" : "LIVE" });
    chrome.action.setBadgeBackgroundColor({ tabId: tabId, color: "#2f6bff" });
  } else if (stateName === "PICKING") {
    chrome.action.setBadgeText({ tabId: tabId, text: "PICK" });
    chrome.action.setBadgeBackgroundColor({ tabId: tabId, color: "#6c47ff" });
  } else if (stateName === "COMPLETED") {
    chrome.action.setBadgeText({ tabId: tabId, text: "2xAI" });
    chrome.action.setBadgeBackgroundColor({ tabId: tabId, color: "#30c463" });
  } else {
    chrome.action.setBadgeText({ tabId: tabId, text: "" });
  }
}

chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (!msg || !msg.type) return false;

  var senderTabId = sender && sender.tab && sender.tab.id;
  var senderOrigin = "";
  try {
    if (sender && sender.tab && sender.tab.url) {
      senderOrigin = new URL(sender.tab.url).origin;
    }
  } catch (_) {}

  if (msg.type === "INJECT_MAIN_BRIDGE") {
    if (!senderTabId) {
      sendResponse({ ok: false });
      return false;
    }
    chrome.scripting
      .executeScript({
        target: { tabId: senderTabId },
        world: "MAIN",
        files: ["pageBridge.js"]
      })
      .then(function () {
        sendResponse({ ok: true });
      })
      .catch(function (err) {
        sendResponse({ ok: false, error: String(err) });
      });
    return true;
  }

  if (msg.type === "CDP_START") {
    var targetTabId = msg.tabId || senderTabId;
    if (!targetTabId) {
      sendResponse({ ok: false, error: "Missing tabId for CDP attach" });
      return false;
    }
    TAB_ACTIVE_SESSIONS.set(targetTabId, {
      active: true,
      origin: senderOrigin || msg.origin || "",
      startedAt: Date.now()
    });
    if (msg.enableCdp === false) {
      sendResponse({ ok: true, attached: false, fallback: "MAIN_WORLD_ONLY" });
      return false;
    }
    attachCdpToTab(targetTabId).then(function (res) {
      sendResponse(res);
    });
    return true;
  }

  if (msg.type === "CDP_STOP") {
    var stopTabId = msg.tabId || senderTabId;
    if (stopTabId) {
      TAB_ACTIVE_SESSIONS.delete(stopTabId);
      detachCdpFromTab(stopTabId).then(function (res) {
        sendResponse(res);
      });
      return true;
    }
    sendResponse({ ok: true });
    return false;
  }

  if (msg.type === "CDP_SNAPSHOT") {
    var snapTabId = msg.tabId || senderTabId;
    var rec = snapTabId ? TAB_CDP.get(snapTabId) : null;
    (async function () {
      var idb = [];
      if (rec && rec.attached && (senderOrigin || msg.origin)) {
        idb = await inspectIndexedDbViaCdp(snapTabId, senderOrigin || msg.origin);
      }
      var parsedScripts = [];
      if (rec) {
        rec.parsedScripts.forEach(function (v) {
          parsedScripts.push(v);
        });
      }
      sendResponse({
        ok: true,
        cdpAttached: Boolean(rec && rec.attached),
        cdpError: rec ? rec.attachError : null,
        networkEntries: rec ? rec.networkEntries.slice() : [],
        wsFrames: rec ? rec.wsFrames.slice() : [],
        sseEvents: rec ? rec.sseEvents.slice() : [],
        parsedScripts: parsedScripts,
        authMechanisms: rec ? Array.from(rec.authMechanisms) : [],
        indexedDb: idb
      });
    })();
    return true;
  }

  if (msg.type === "FETCH_SCRIPT_SOURCES") {
    if (!sender || sender.id !== chrome.runtime.id || !sender.tab) {
      sendResponse({ sources: [] });
      return false;
    }
    fetchScriptSourcesBatch(msg.urls, senderOrigin, senderTabId).then(function (sources) {
      sendResponse({ sources: sources });
    });
    return true;
  }

  if (msg.type === "FETCH_SOURCEMAPS") {
    if (!sender || sender.id !== chrome.runtime.id || !sender.tab) {
      sendResponse({ recoveredFilePaths: [], recoveredKeyModules: [] });
      return false;
    }
    fetchSourceMapTrees(msg.candidates, senderOrigin).then(function (res) {
      sendResponse(res);
    });
    return true;
  }

  if (msg.type === "CHECK_TAB_SESSION") {
    var activeMeta = senderTabId ? TAB_ACTIVE_SESSIONS.get(senderTabId) : null;
    sendResponse({
      ok: true,
      active: Boolean(activeMeta && activeMeta.active && (!activeMeta.origin || activeMeta.origin === senderOrigin)),
      sessionMeta: activeMeta || null
    });
    return true;
  }

  if (msg.type === "CAPTURE_STATE_CHANGED") {
    updateBadge(senderTabId, msg.state, msg.viewCount || 0);
    if (msg.state === "IDLE" && senderTabId) {
      TAB_ACTIVE_SESSIONS.delete(senderTabId);
    }
    sendResponse({ ok: true });
    return false;
  }

  if (msg.type === "OPEN_STUDIO") {
    var studioUrl = chrome.runtime.getURL("studio.html");
    chrome.tabs.create({ url: studioUrl }, function (tab) {
      sendResponse({ ok: true, tabId: tab && tab.id });
    });
    return true;
  }

  if (msg.type === "POPUP_ACTION") {
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      var activeTab = tabs && tabs[0];
      if (!activeTab || !activeTab.id) {
        sendResponse({ ok: false, error: "No active browser tab found." });
        return;
      }
      ensureAndSendToTab(activeTab.id, activeTab.url || "", msg.payload).then(function (result) {
        sendResponse(result);
      });
    });
    return true;
  }

  return false;
});

chrome.commands.onCommand.addListener(function (command) {
  chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
    var activeTab = tabs && tabs[0];
    if (!activeTab || !activeTab.id) return;

    if (command === "toggle-analyzer") {
      ensureAndSendToTab(activeTab.id, activeTab.url || "", { type: "START_FULL_ANALYSIS" });
    } else if (command === "pick-component") {
      ensureAndSendToTab(activeTab.id, activeTab.url || "", { type: "START_COMPONENT_PICKER" });
    } else if (command === "compile-dual-prompts") {
      ensureAndSendToTab(activeTab.id, activeTab.url || "", { type: "FINISH_AND_COMPILE" });
    }
  });
});
