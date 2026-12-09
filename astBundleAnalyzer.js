// ExactApp Cloner v2.0 — Multi-Chunk Acorn AST Business-Logic, Canvas-Math & Closure Analyzer
//
// Upgraded for massive Webflow / Framer / Canva / Zapier / Devin-scale web applications:
// 1. Non-blocking time-sliced Acorn AST analysis across up to 95 loaded + background-prefetched lazy chunks.
// 2. Extracts high-value Core Business-Logic Functions directly from AST:
//    - Canvas / Viewport / Snapping / Hit-Test / Geometry / Transform Math functions
//    - Command / Undo-Redo / Transaction / Scene-Tree / Reparenting functions
//    - Property-Inspector / Style-Compiler / Unit-Conversion / Code-Export functions
//    - State Reducers, Action Creators, Zod/Yup Validators, and Feature/Permission Gates
// 3. Webpack / Rspack / Turbopack / Vite Module Unpacker + SourceMap Directory & Source Reconstructor.
// 4. Depth-3 Recursive Lexical Closure & Helper Slicer (ExactMotion v3.1 heritage, scaled for large bundles).

(function () {
  var NS = (globalThis.__ExactApp = globalThis.__ExactApp || {});
  if (NS.AstBundleAnalyzer && NS.AstBundleAnalyzer.version === "2.0.0") return;

  var API_PATH_RE = /^(?:https?:\/\/[^/]+)?(\/(?:api|v\d+|graphql|gql|trpc|rpc|rest|internal|auth|oauth|webhooks?|ws|socket|sse|stream|events)(?:\/[A-Za-z0-9._~:@!$&'()*+,;=%{}-]*)*)$/i;
  var CLIENT_ROUTE_RE = /^\/[a-zA-Z0-9_-]+(?:\/(?::[a-zA-Z0-9_]+|\[[a-zA-Z0-9_.]+\]|[a-zA-Z0-9_-]+))*$/;
  var IGNORE_ROUTE_PREFIX_RE = /^\/(?:_next|static|assets|images|img|icons|fonts|favicon|manifest|sw\.js|workbox|cdn-cgi|__)/i;

  // High-signal domain function name patterns in complex web apps & visual editors
  var DOMAIN_FN_NAME_RE = /(?:canvas|viewport|camera|pan|zoom|snap|align|hitTest|bounding|selection|resize|rotate|transform|matrix|layer|node|edge|connect|reparent|insert|duplicate|clipboard|serialize|deserialize|compile|export|import|parse|format|unit|style|css|token|undo|redo|history|command|transaction|patch|diff|validate|formula|evaluate|calculate|schedule|workflow|trigger|agent|stream|permission)/i;

  function clip(s, max) {
    var str = String(s || "");
    return str.length > (max || 500) ? str.slice(0, max || 500) + "…" : str;
  }

  function templateLiteralToPattern(node) {
    if (!node || node.type !== "TemplateLiteral") return "";
    var parts = [];
    var quasis = node.quasis || [];
    var exprs = node.expressions || [];
    for (var i = 0; i < quasis.length; i++) {
      parts.push((quasis[i].value && (quasis[i].value.cooked || quasis[i].value.raw)) || "");
      if (i < exprs.length) {
        var ex = exprs[i];
        var paramName = "param" + (i + 1);
        if (ex.type === "Identifier" && ex.name.length <= 24) paramName = ex.name;
        else if (ex.type === "MemberExpression" && ex.property && ex.property.type === "Identifier") {
          paramName = ex.property.name;
        }
        parts.push(":" + paramName);
      }
    }
    return parts.join("");
  }

  function parseAstSafe(code) {
    var acorn = globalThis.acorn;
    if (!acorn || typeof acorn.parse !== "function") return null;
    var opts = {
      ecmaVersion: "latest",
      allowHashBang: true,
      allowAwaitOutsideFunction: true,
      allowImportExportEverywhere: true,
      allowReturnOutsideFunction: true
    };
    try {
      opts.sourceType = "module";
      return acorn.parse(code, opts);
    } catch (_) {
      try {
        opts.sourceType = "script";
        return acorn.parse(code, opts);
      } catch (_2) {
        return null;
      }
    }
  }

  function classifyDomainCategory(name, src) {
    var combined = (name || "") + " " + (src || "").slice(0, 600);
    if (/snap|align|hitTest|bounding|zoom|pan|viewport|screenTo|worldTo|matrix|resize|rotate/i.test(combined)) {
      return "canvas-geometry-and-selection";
    }
    if (/undo|redo|history|command|transaction|patch/i.test(combined)) {
      return "undo-redo-and-command-bus";
    }
    if (/style|css|unit|token|inspector|property|color|gradient|flex|grid/i.test(combined)) {
      return "property-editing-and-style-engine";
    }
    if (/serialize|deserialize|compile|export|import|parse|ast|codegen/i.test(combined)) {
      return "document-serialization-and-export";
    }
    if (/edge|handle|onConnect|workflow|dag|nodeType|trigger|step/i.test(combined)) {
      return "workflow-and-node-graph";
    }
    return "core-business-logic";
  }

  function classifyModuleTags(src) {
    var tags = [];
    if (/fetch\(|axios|XMLHttpRequest|\/api\//i.test(src)) tags.push("api-client");
    if (/graphql|gql`|mutation\s+\w+|query\s+\w+/i.test(src)) tags.push("graphql");
    if (/createStore|zustand|useReducer|configureStore|createSlice/i.test(src)) tags.push("state-store");
    if (/canvas|getContext|Konva|fabric|viewport|zoom|pan|snap|boundingBox/i.test(src)) tags.push("canvas-engine");
    if (/style|padding|margin|gridTemplate|flexDirection|borderRadius|unit/i.test(src)) tags.push("property-editor");
    if (/nodes|edges|onConnect|handle|workflow|trigger|step/i.test(src)) tags.push("workflow-graph");
    if (/undo|redo|historyStack|command|transaction/i.test(src)) tags.push("undo-history");
    if (/WebSocket|EventSource|stream|tool_call|assistant/i.test(src)) tags.push("realtime-stream");
    if (/permission|role|canEdit|isAdmin|featureFlag/i.test(src)) tags.push("permissions-rbac");
    return tags;
  }

  function unpackWebpackModulesFromAst(ast, code, scriptUrl, outModules) {
    var walk = globalThis.acorn && globalThis.acorn.walk;
    if (!ast || !walk || typeof walk.simple !== "function") return 0;
    var count = 0;

    walk.simple(ast, {
      CallExpression: function (node) {
        if (
          node.callee &&
          node.callee.type === "MemberExpression" &&
          node.callee.property &&
          node.callee.property.name === "push" &&
          node.arguments &&
          node.arguments.length === 1 &&
          node.arguments[0].type === "ArrayExpression"
        ) {
          var tuple = node.arguments[0].elements || [];
          var modsObj = tuple[1];
          if (modsObj && modsObj.type === "ObjectExpression" && Array.isArray(modsObj.properties)) {
            for (var i = 0; i < modsObj.properties.length; i++) {
              var prop = modsObj.properties[i];
              if (!prop || !prop.key || !prop.value) continue;
              if (prop.value.type !== "FunctionExpression" && prop.value.type !== "ArrowFunctionExpression") continue;
              count++;
              var modId = prop.key.value !== undefined ? String(prop.key.value) : prop.key.name || String(i);
              var modSrc = code.slice(prop.value.start, prop.value.end);
              var isVendor =
                modSrc.length > 68000 ||
                /SECRET_INTERNALS_DO_NOT_USE|__esModule.*react\.production|Symbol\.for\("react\./.test(modSrc);
              if (
                !isVendor &&
                outModules.length < 48 &&
                /(?:fetch\(|axios|graphql|mutation|query|useStore|createStore|reducer|dispatch|canvas|viewport|zoom|snap|selection|undo|redo|style|inspector|compile|export|workflow|nodeTypes|edges|socket|EventSource|permission)/i.test(
                  modSrc
                )
              ) {
                outModules.push({
                  moduleId: modId,
                  bundle: scriptUrl,
                  byteLength: modSrc.length,
                  tags: classifyModuleTags(modSrc),
                  sourcePreview: clip(modSrc, 3200)
                });
              }
            }
          }
        }
      }
    });
    return count;
  }

  function inferNearbyHttpMethod(text, pos) {
    var win = text.slice(Math.max(0, pos - 150), Math.min(text.length, pos + 190));
    var m =
      /\bmethod\s*:\s*["'](GET|POST|PUT|PATCH|DELETE)["']/i.exec(win) ||
      /\.(get|post|put|patch|delete)\s*\(/i.exec(win);
    return m ? m[1].toUpperCase() : "UNKNOWN";
  }

  function fastScanLargeBundle(text, scriptUrl, acc) {
    var m;
    var apiRe = /["'`]((?:https?:\/\/[A-Za-z0-9.-]+)?\/(?:api|v\d+|graphql|trpc|rpc)\/[A-Za-z0-9/_:${}.-]+)["'`]/g;
    var hits = 0;
    while ((m = apiRe.exec(text)) && hits++ < 150) {
      var cleaned = m[1].replace(/\$\{([A-Za-z0-9_$.]+)\}/g, function (_all, expr) {
        return ":" + (expr.split(".").pop() || "param");
      });
      acc.endpoints.set(cleaned, {
        endpoint: cleaned,
        methodHint: inferNearbyHttpMethod(text, m.index),
        discoveredIn: scriptUrl,
        via: "large-bundle-scan"
      });
    }

    var gqlRe = /\b(query|mutation|subscription)\s+([A-Za-z0-9_]{3,52})\s*(\([^)]{0,260}\))?\s*\{/g;
    var gHits = 0;
    while ((m = gqlRe.exec(text)) && gHits++ < 65) {
      var opKey = m[1] + " " + m[2];
      if (!acc.graphqlOps.has(opKey)) {
        acc.graphqlOps.set(opKey, {
          operationType: m[1],
          operationName: m[2],
          signature: clip(text.slice(m.index, m.index + 560), 540),
          discoveredIn: scriptUrl
        });
      }
    }

    var routeRe = /\bpath\s*:\s*["'](\/[a-zA-Z0-9_/:[\]-]{2,80})["']/g;
    var rHits = 0;
    while ((m = routeRe.exec(text)) && rHits++ < 80) {
      if (!IGNORE_ROUTE_PREFIX_RE.test(m[1])) acc.routes.add(m[1]);
    }

    var dynImpRe = /\bimport\s*\(\s*["']([^"']+\.m?js[^"']*)["']\s*\)/g;
    var dHits = 0;
    while ((m = dynImpRe.exec(text)) && dHits++ < 60) {
      try { acc.lazyChunks.add(new URL(m[1], scriptUrl || location.href).href); } catch (_) {}
    }

    // Also harvest named domain functions in large bundles!
    var domFnRe = /\bfunction\s+([A-Za-z_$][\w$]{3,48})\s*\(([^)]{0,120})\)\s*\{/g;
    var fHits = 0;
    while ((m = domFnRe.exec(text)) && fHits < 30 && acc.domainAlgorithms.length < 55) {
      var fnName = m[1];
      if (DOMAIN_FN_NAME_RE.test(fnName) && !acc.seenDomainFnNames.has(fnName)) {
        acc.seenDomainFnNames.add(fnName);
        fHits++;
        var snippet = clip(text.slice(m.index, m.index + 2400), 2200);
        acc.domainAlgorithms.push({
          name: fnName,
          category: classifyDomainCategory(fnName, snippet),
          bundle: scriptUrl,
          source: snippet
        });
      }
    }
  }

  function recordAstDomainFunction(name, fnNode, text, url, acc) {
    if (!fnNode || acc.domainAlgorithms.length >= 55) return;
    var len = fnNode.end - fnNode.start;
    if (len < 55 || len > 14000) return;
    var src = text.slice(fnNode.start, fnNode.end);

    // Must either have a clear domain identifier OR contain domain math / editor / command idioms
    var namedMatch = name && name.length >= 4 && DOMAIN_FN_NAME_RE.test(name);
    var bodyMatch =
      !namedMatch &&
      len >= 120 &&
      len <= 4200 &&
      /(?:getBoundingClientRect|clientX|deltaY|zoom|scale|snap|undoStack|redoStack|setProperty|cssText|serialize|export|onConnect|DataTransfer|postMessage)/.test(
        src
      ) &&
      !/SECRET_INTERNALS|__react|createElement\("svg"/.test(src);

    if (!namedMatch && !bodyMatch) return;
    var key = (name || "anon") + "::" + src.slice(0, 80);
    if (acc.seenDomainFnNames.has(key)) return;
    acc.seenDomainFnNames.add(key);

    acc.domainAlgorithms.push({
      name: name || "anonymousDomainFn",
      category: classifyDomainCategory(name, src),
      bundle: url,
      source: clip(src, 3400)
    });
  }

  function analyzeSingleScriptAst(scriptObj, acc) {
    var text = scriptObj.text || "";
    var url = scriptObj.url || "inline-script";
    if (!text || text.length < 24) return;

    var smMatch = /\/\/[#@]\s*sourceMappingURL=([^\s*'"]+)/.exec(text.slice(-650));
    if (smMatch && smMatch[1] && smMatch[1].indexOf("data:") !== 0 && /^https?:/i.test(url)) {
      try {
        var mapUrl = new URL(smMatch[1], url).href;
        if (acc.sourceMapCandidates.length < 22) {
          acc.sourceMapCandidates.push({ scriptUrl: url, mapUrl: mapUrl });
        }
      } catch (_) {}
    }

    if (text.length > 2200000) {
      fastScanLargeBundle(text, url, acc);
      return;
    }

    var ast = parseAstSafe(text);
    var walk = globalThis.acorn && globalThis.acorn.walk;
    if (!ast || !walk || typeof walk.simple !== "function") {
      fastScanLargeBundle(text, url, acc);
      return;
    }

    acc.astParsedCount++;
    acc.unpackedWebpackModulesCount += unpackWebpackModulesFromAst(ast, text, url, acc.unpackedModules);

    walk.simple(ast, {
      FunctionDeclaration: function (node) {
        var name = node.id && node.id.name ? node.id.name : "";
        recordAstDomainFunction(name, node, text, url, acc);
      },

      VariableDeclarator: function (node) {
        if (
          node.id &&
          node.id.type === "Identifier" &&
          node.init &&
          (node.init.type === "ArrowFunctionExpression" || node.init.type === "FunctionExpression")
        ) {
          recordAstDomainFunction(node.id.name, node.init, text, url, acc);
        }
      },

      MethodDefinition: function (node) {
        var mName = node.key && (node.key.name || node.key.value);
        if (mName && node.value) {
          recordAstDomainFunction(String(mName), node.value, text, url, acc);
        }
      },

      Literal: function (node) {
        if (typeof node.value !== "string") return;
        var v = node.value.trim();
        if (v.length < 3 || v.length > 260) return;

        if (API_PATH_RE.test(v)) {
          if (!acc.endpoints.has(v) && acc.endpoints.size < 260) {
            acc.endpoints.set(v, {
              endpoint: v,
              methodHint: inferNearbyHttpMethod(text, node.start),
              discoveredIn: url,
              via: "acorn-ast-literal"
            });
          }
        } else if (
          CLIENT_ROUTE_RE.test(v) &&
          !IGNORE_ROUTE_PREFIX_RE.test(v) &&
          v.split("/").length <= 6 &&
          !/\.(js|css|svg|png|json)$/i.test(v)
        ) {
          if (acc.routes.size < 160) acc.routes.add(v);
        } else if (/^\s*(?:query|mutation|subscription)\s+([A-Za-z0-9_]+)/.test(v)) {
          var gm = /^\s*(query|mutation|subscription)\s+([A-Za-z0-9_]+)/.exec(v);
          var gKey = gm[1] + " " + gm[2];
          if (!acc.graphqlOps.has(gKey) && acc.graphqlOps.size < 100) {
            acc.graphqlOps.set(gKey, {
              operationType: gm[1],
              operationName: gm[2],
              signature: clip(v.replace(/\s+/g, " "), 560),
              discoveredIn: url
            });
          }
        }
      },

      TemplateLiteral: function (node) {
        var pat = templateLiteralToPattern(node).trim();
        if (!pat || pat.length < 4) return;
        if (API_PATH_RE.test(pat) || /\/(?:api|v\d+|trpc|rpc|graphql)\//i.test(pat)) {
          if (!acc.endpoints.has(pat) && acc.endpoints.size < 260) {
            acc.endpoints.set(pat, {
              endpoint: pat,
              methodHint: inferNearbyHttpMethod(text, node.start),
              discoveredIn: url,
              via: "acorn-ast-template"
            });
          }
        }
        if (/^\s*(?:query|mutation|subscription)\s+([A-Za-z0-9_]+)/.test(pat)) {
          var gm = /^\s*(query|mutation|subscription)\s+([A-Za-z0-9_]+)/.exec(pat);
          var gKey = gm[1] + " " + gm[2];
          if (!acc.graphqlOps.has(gKey) && acc.graphqlOps.size < 100) {
            acc.graphqlOps.set(gKey, {
              operationType: gm[1],
              operationName: gm[2],
              signature: clip(pat.replace(/\s+/g, " "), 560),
              discoveredIn: url
            });
          }
        }
      },

      ImportExpression: function (node) {
        if (node.source && node.source.type === "Literal" && typeof node.source.value === "string") {
          var raw = node.source.value;
          if (/^https?:|\.\.?\//.test(raw) && /^https?:/i.test(url) && acc.lazyChunks.size < 110) {
            try { acc.lazyChunks.add(new URL(raw, url).href); } catch (_) {}
          }
        }
      },

      SwitchCase: function (node) {
        if (
          node.test &&
          node.test.type === "Literal" &&
          typeof node.test.value === "string" &&
          /^[A-Z][A-Z0-9_/:.-]{2,56}$/.test(node.test.value)
        ) {
          if (acc.actionTypes.size < 180) acc.actionTypes.add(node.test.value);
        }
      },

      CallExpression: function (node) {
        var calleeName = "";
        if (node.callee.type === "Identifier") calleeName = node.callee.name;
        else if (node.callee.type === "MemberExpression" && node.callee.property && node.callee.property.type === "Identifier") {
          calleeName = node.callee.property.name;
        }

        if (
          /^(?:hasPermission|checkPermission|requireRole|hasRole|isFeatureEnabled|useFeatureFlag|canAccess|canEdit)$/i.test(calleeName) &&
          node.arguments &&
          node.arguments[0] &&
          node.arguments[0].type === "Literal" &&
          acc.permissionChecks.size < 80
        ) {
          acc.permissionChecks.add(calleeName + "(" + JSON.stringify(node.arguments[0].value) + ")");
        }

        if (
          calleeName === "object" &&
          node.callee.type === "MemberExpression" &&
          node.callee.object &&
          node.callee.object.type === "Identifier" &&
          (node.callee.object.name === "z" || node.callee.object.name === "yup" || node.callee.object.name === "Yup") &&
          acc.validationSchemas.length < 32
        ) {
          acc.validationSchemas.push({
            library: node.callee.object.name === "z" ? "Zod" : "Yup",
            discoveredIn: url,
            schemaCode: text.slice(node.start, Math.min(node.end, node.start + 1000))
          });
        }
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Depth-3 Recursive Lexical Block Closure & Helper Slicer
  // ---------------------------------------------------------------------------
  var REGEX_PRECEDING_WORDS = new Set("return typeof case in of do else void delete instanceof new throw yield await".split(" "));
  var KEYWORDS = new Set(
    (
      "if else for while do switch case break continue return function var let const new delete typeof instanceof " +
      "void in of this super class extends try catch finally throw async await yield import export default null " +
      "true false with debugger static get set undefined NaN Infinity arguments"
    ).split(" ")
  );
  var HOST_GLOBALS = new Set(
    (
      "window self top parent globalThis document navigator location history screen performance console localStorage " +
      "sessionStorage indexedDB crypto Math JSON Reflect Intl Object Array String Number Boolean Symbol BigInt Date " +
      "RegExp Error TypeError RangeError Promise Map Set WeakMap WeakSet Proxy Function parseInt parseFloat isNaN " +
      "isFinite encodeURIComponent decodeURIComponent encodeURI decodeURI setTimeout clearTimeout setInterval " +
      "clearInterval requestAnimationFrame cancelAnimationFrame queueMicrotask fetch alert confirm prompt " +
      "structuredClone getComputedStyle matchMedia URL URLSearchParams FormData Blob File FileReader Event " +
      "CustomEvent KeyboardEvent MouseEvent PointerEvent Node Element HTMLElement Image Audio Worker event require module " +
      "exports define AbortController TextEncoder TextDecoder Uint8Array Float32Array ArrayBuffer"
    ).split(" ")
  );

  function isWordChar(code) {
    return (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122) || code === 95 || code === 36;
  }

  function skipQuoted(text, i, quote) {
    var n = text.length;
    i++;
    while (i < n) {
      var c = text[i];
      if (c === "\\") { i += 2; continue; }
      if (c === quote) return i + 1;
      if (c === "\n") return i;
      i++;
    }
    return n;
  }

  function skipTemplate(text, i) {
    var n = text.length;
    i++;
    while (i < n) {
      var c = text[i];
      if (c === "\\") { i += 2; continue; }
      if (c === "`") return i + 1;
      if (c === "$" && text[i + 1] === "{") {
        i += 2;
        var depth = 1;
        while (i < n && depth > 0) {
          var d = text[i];
          if (d === '"' || d === "'") { i = skipQuoted(text, i, d); continue; }
          if (d === "`") { i = skipTemplate(text, i); continue; }
          if (d === "{") depth++;
          else if (d === "}") depth--;
          i++;
        }
        continue;
      }
      i++;
    }
    return n;
  }

  function lexBlocks(text) {
    var n = text.length;
    var openArr = [];
    var closeArr = [];
    var parentArr = [];
    var stack = [];
    var prevIsOperand = false;
    var i = 0;

    while (i < n) {
      var code = text.charCodeAt(i);
      if (code === 32 || code === 10 || code === 13 || code === 9) { i++; continue; }
      var c = text[i];
      if (c === "/") {
        var next = text[i + 1];
        if (next === "/") {
          var eol = text.indexOf("\n", i);
          if (eol === -1) break;
          i = eol;
          continue;
        }
        if (next === "*") {
          var end = text.indexOf("*/", i + 2);
          if (end === -1) break;
          i = end + 2;
          continue;
        }
        if (!prevIsOperand) {
          i++;
          var inClass = false;
          while (i < n) {
            var d = text[i];
            if (d === "\\") { i += 2; continue; }
            if (d === "\n") break;
            if (d === "[") inClass = true;
            else if (d === "]") inClass = false;
            else if (d === "/" && !inClass) { i++; break; }
            i++;
          }
          while (i < n && isWordChar(text.charCodeAt(i))) i++;
          prevIsOperand = true;
          continue;
        }
        prevIsOperand = false;
        i++;
        continue;
      }
      if (c === '"' || c === "'") { i = skipQuoted(text, i, c); prevIsOperand = true; continue; }
      if (c === "`") { i = skipTemplate(text, i); prevIsOperand = true; continue; }
      if (isWordChar(code)) {
        var start = i;
        while (i < n && isWordChar(text.charCodeAt(i))) i++;
        prevIsOperand = !REGEX_PRECEDING_WORDS.has(text.slice(start, i));
        continue;
      }
      if (c === "{") {
        var idx = openArr.length;
        openArr.push(i);
        closeArr.push(Infinity);
        parentArr.push(stack.length ? stack[stack.length - 1] : -1);
        stack.push(idx);
        prevIsOperand = false;
      } else if (c === "}") {
        var top = stack.pop();
        if (top !== undefined) closeArr[top] = i;
        prevIsOperand = true;
      } else {
        prevIsOperand = c === ")" || c === "]";
      }
      i++;
    }
    return { openArr: openArr, closeArr: closeArr, parentArr: parentArr };
  }

  function innermostBlock(lex, pos) {
    var lo = 0, hi = lex.openArr.length - 1, k = -1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (lex.openArr[mid] < pos) { k = mid; lo = mid + 1; }
      else hi = mid - 1;
    }
    while (k !== -1 && lex.closeArr[k] < pos) k = lex.parentArr[k];
    return k;
  }

  function blockIndexAt(lex, openPos) {
    var lo = 0, hi = lex.openArr.length - 1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (lex.openArr[mid] === openPos) return mid;
      if (lex.openArr[mid] < openPos) lo = mid + 1;
      else hi = mid - 1;
    }
    return -1;
  }

  function stripLiterals(src) {
    return src
      .replace(/\/\*[\s\S]*?\*\//g, " ")
      .replace(/(^|[^:\\])\/\/[^\n]*/g, "$1 ")
      .replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, '""')
      .replace(/`(?:[^`\\]|\\.)*`/g, '""');
  }

  function freeIdentifiers(src, limit) {
    var code = stripLiterals(src);
    var out = [];
    var seen = new Set();
    var re = /(?<![.\w$])[A-Za-z_$][\w$]*/g;
    var m;
    while ((m = re.exec(code)) && out.length < (limit || 28)) {
      var name = m[0];
      if (seen.has(name) || KEYWORDS.has(name) || HOST_GLOBALS.has(name)) continue;
      seen.add(name);
      out.push(name);
    }
    return out;
  }

  function escapeRegex(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function matchingParen(text, openPos) {
    var depth = 0;
    var limit = Math.min(text.length, openPos + 4500);
    for (var i = openPos; i < limit; i++) {
      var c = text[i];
      if (c === '"' || c === "'") { i = skipQuoted(text, i, c) - 1; continue; }
      if (c === "`") { i = skipTemplate(text, i) - 1; continue; }
      if (c === "(") depth++;
      else if (c === ")") {
        depth--;
        if (depth === 0) return i;
      }
    }
    return -1;
  }

  function functionEndFrom(text, lex, fromPos) {
    var paren = text.indexOf("(", fromPos);
    if (paren === -1 || paren - fromPos > 220) return -1;
    var closeParen = matchingParen(text, paren);
    if (closeParen === -1) return -1;
    var brace = closeParen + 1;
    while (brace < text.length && /\s/.test(text[brace])) brace++;
    if (text[brace] !== "{") return -1;
    var bi = blockIndexAt(lex, brace);
    if (bi === -1 || lex.closeArr[bi] === Infinity) return -1;
    return lex.closeArr[bi] + 1;
  }

  function findDefinition(text, lex, name, nearPos, excludeStart, excludeEnd) {
    var esc = escapeRegex(name);
    var patterns = [
      { re: new RegExp("(?<![\\w$.])(?:async\\s+)?function\\s*\\*?\\s*" + esc + "\\s*\\(", "g"), kind: "function" },
      { re: new RegExp("(?<![\\w$.])class\\s+" + esc + "(?![\\w$])", "g"), kind: "class" },
      { re: new RegExp("(?<![\\w$.])(?:var|let|const)\\s+" + esc + "\\s*=(?![=>])", "g"), kind: "decl" }
    ];
    var chain = [];
    var k = innermostBlock(lex, nearPos);
    while (k !== -1) { chain.push(k); k = lex.parentArr[k]; }
    var ancestors = new Set(chain);
    var windowStart = Math.max(0, nearPos - 420000);
    var windowEnd = Math.min(text.length, nearPos + 240000);

    var best = null;
    for (var p = 0; p < patterns.length; p++) {
      var m;
      var guard = 0;
      patterns[p].re.lastIndex = windowStart;
      while ((m = patterns[p].re.exec(text)) && guard++ < 1800) {
        var pos = m.index;
        if (pos > windowEnd) break;
        if (pos >= excludeStart && pos < excludeEnd) continue;
        var owner = innermostBlock(lex, pos);
        if (owner !== -1 && !ancestors.has(owner)) continue;
        var dist = Math.abs(nearPos - pos);
        if (!best || dist < best.dist) {
          best = { pos: pos, matchEnd: pos + m[0].length, kind: patterns[p].kind, dist: dist };
        }
      }
    }
    if (!best) return null;

    var end = -1;
    if (best.kind === "function") end = functionEndFrom(text, lex, best.matchEnd - 1);
    else if (best.kind === "class") {
      var brace = text.indexOf("{", best.matchEnd);
      var bi = brace !== -1 && brace - best.matchEnd < 220 ? blockIndexAt(lex, brace) : -1;
      end = bi !== -1 && lex.closeArr[bi] !== Infinity ? lex.closeArr[bi] + 1 : -1;
    } else {
      end = Math.min(text.length, best.matchEnd + 3200);
      var semi = text.indexOf(";\n", best.matchEnd);
      if (semi !== -1 && semi < end) end = semi + 1;
    }
    if (end === -1 || end <= best.pos) return null;
    return { name: name, start: best.pos, end: end, text: clip(text.slice(best.pos, end), 6500) };
  }

  function sliceHandlerClosures(functions, scripts) {
    if (!Array.isArray(functions) || !functions.length || !Array.isArray(scripts) || !scripts.length) {
      return { enclosingScopes: [], definitions: [], functionsLocated: 0 };
    }
    var lexCache = new Map();
    function lexOf(si) {
      if (!lexCache.has(si)) lexCache.set(si, lexBlocks(scripts[si].text));
      return lexCache.get(si);
    }

    var t0 = Date.now();
    var located = [];
    for (var f = 0; f < functions.length && f < 65; f++) {
      if (Date.now() - t0 > 3000) break;
      var needle = functions[f].needle;
      if (!needle || needle.length < 14) continue;
      for (var s = 0; s < scripts.length; s++) {
        var at = scripts[s].text.indexOf(needle);
        if (at !== -1) {
          located.push({ fn: functions[f], script: s, start: at, end: at + (functions[f].length || needle.length) });
          break;
        }
      }
    }

    var enclosingScopes = [];
    var definitions = [];
    var defKeys = new Set();
    var scopeBudget = 78000;
    var defBudget = 110000;
    var queue = [];

    for (var l = 0; l < located.length; l++) {
      if (Date.now() - t0 > 3400) break;
      var loc = located[l];
      var text = scripts[loc.script].text;
      var lex = lexOf(loc.script);
      loc.fn.locatedIn = scripts[loc.script].url;

      if (enclosingScopes.length < 9 && scopeBudget > 0) {
        var block = innermostBlock(lex, loc.start);
        var climbs = 0;
        var hLen = loc.end - loc.start;
        while (block !== -1 && climbs++ < 12) {
          var sz = lex.closeArr[block] - lex.openArr[block];
          if (sz > 18000) { block = -2; break; }
          if (sz >= hLen + 280) break;
          block = lex.parentArr[block];
        }
        if (block >= 0 && lex.closeArr[block] !== Infinity) {
          var from = Math.max(0, lex.openArr[block] - 180);
          var to = lex.closeArr[block] + 1;
          if (to - from <= scopeBudget) {
            var already = enclosingScopes.some(function (sc) {
              return sc.script === scripts[loc.script].url && Math.abs(sc.from - from) < 90;
            });
            if (!already) {
              scopeBudget -= to - from;
              enclosingScopes.push({
                script: scripts[loc.script].url,
                from: from,
                containsFunction: loc.fn.id,
                text: text.slice(from, to).trim()
              });
            }
          }
        }
      }

      queue.push({
        src: loc.fn.source,
        script: loc.script,
        near: loc.start,
        start: loc.start,
        end: loc.end,
        depth: 0,
        usedBy: loc.fn.id
      });
    }

    // Depth-3 recursive helper resolution (resolves helpers called by helpers!)
    var guard = 0;
    while (queue.length && definitions.length < 80 && defBudget > 0 && guard++ < 450) {
      if (Date.now() - t0 > 3800) break;
      var item = queue.shift();
      var names = freeIdentifiers(item.src, 24);
      var sText = scripts[item.script].text;
      var sLex = lexOf(item.script);
      for (var n = 0; n < names.length && definitions.length < 80 && defBudget > 0; n++) {
        var def = findDefinition(sText, sLex, names[n], item.near, item.start, item.end);
        if (!def) continue;
        var dk = item.script + ":" + def.start;
        if (defKeys.has(dk)) continue;
        defKeys.add(dk);
        defBudget -= def.text.length;
        definitions.push({
          name: def.name,
          script: scripts[item.script].url,
          usedBy: item.usedBy,
          text: def.text
        });
        if (item.depth < 3) {
          queue.push({
            src: def.text,
            script: item.script,
            near: def.start,
            start: def.start,
            end: def.end,
            depth: item.depth + 1,
            usedBy: def.name
          });
        }
      }
    }

    enclosingScopes.forEach(function (s) { delete s.from; });
    return {
      functionsLocated: located.length,
      enclosingScopes: enclosingScopes,
      definitions: definitions
    };
  }

  function collectPageScriptInventory(extraLazyUrls, cdpParsedScripts) {
    var inlineScripts = [];
    var externalUrls = [];
    var seen = new Set();

    var tags = document.querySelectorAll("script");
    for (var i = 0; i < tags.length; i++) {
      var sc = tags[i];
      if (sc.src) {
        if (/^https?:/i.test(sc.src) && !seen.has(sc.src)) {
          seen.add(sc.src);
          externalUrls.push(sc.src);
        }
      } else {
        var type = (sc.getAttribute("type") || "").toLowerCase();
        if (type && type !== "module" && type.indexOf("javascript") === -1) continue;
        var txt = (sc.textContent || "").trim();
        if (txt.length > 30 && inlineScripts.length < 40) {
          inlineScripts.push({ url: "inline-script-#" + (i + 1), text: txt });
        }
      }
    }

    // Also include scripts loaded inside same-origin `<iframe>` stages (e.g. Webflow/Studio canvas runtime scripts!)
    try {
      var iframes = document.querySelectorAll("iframe");
      for (var f = 0; f < iframes.length && f < 3; f++) {
        var iDoc = iframes[f].contentDocument;
        if (!iDoc) continue;
        var iTags = iDoc.querySelectorAll("script");
        for (var it = 0; it < iTags.length; it++) {
          if (iTags[it].src && /^https?:/i.test(iTags[it].src) && !seen.has(iTags[it].src)) {
            seen.add(iTags[it].src);
            externalUrls.push(iTags[it].src);
          } else if (!iTags[it].src && (iTags[it].textContent || "").trim().length > 40 && inlineScripts.length < 45) {
            inlineScripts.push({ url: "iframe-stage-inline-script-#" + (it + 1), text: (iTags[it].textContent || "").trim() });
          }
        }
      }
    } catch (_) {}

    try {
      var resEntries = performance.getEntriesByType("resource");
      for (var r = 0; r < resEntries.length; r++) {
        var name = resEntries[r].name;
        if ((resEntries[r].initiatorType === "script" || /\.m?js(?:\?|$)/i.test(name)) && /^https?:/i.test(name) && !seen.has(name)) {
          seen.add(name);
          externalUrls.push(name);
        }
      }
    } catch (_) {}

    if (Array.isArray(cdpParsedScripts)) {
      cdpParsedScripts.forEach(function (s) {
        if (s && s.url && /^https?:/i.test(s.url) && !seen.has(s.url)) {
          seen.add(s.url);
          externalUrls.push(s.url);
        }
      });
    }

    if (Array.isArray(extraLazyUrls)) {
      extraLazyUrls.forEach(function (u) {
        if (u && /^https?:/i.test(u) && !seen.has(u)) {
          seen.add(u);
          externalUrls.push(u);
        }
      });
    }

    var filteredUrls = externalUrls.filter(function (u) {
      return !/googletagmanager|google-analytics|doubleclick|connect\.facebook|hotjar|intercomcdn|clarity\.ms|tiktok\.com/i.test(u);
    });

    return {
      inlineScripts: inlineScripts,
      externalUrls: filteredUrls.slice(0, 90)
    };
  }

  function sendSwMessage(payload) {
    return new Promise(function (resolve) {
      if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.id) {
        resolve(null);
        return;
      }
      try {
        chrome.runtime.sendMessage(payload, function (resp) {
          if (chrome.runtime.lastError) resolve(null);
          else resolve(resp || null);
        });
      } catch (_) {
        resolve(null);
      }
    });
  }

  async function runFullAstAndBundleAnalysis(options) {
    options = options || {};
    var extraLazyUrls = options.lazyChunkUrls || [];
    var cdpScripts = options.cdpParsedScripts || [];
    var appFunctions = (options.appLogic && options.appLogic.functions) || [];

    var inv = collectPageScriptInventory(extraLazyUrls, cdpScripts);
    var fetchedResp = await sendSwMessage({ type: "FETCH_SCRIPT_SOURCES", urls: inv.externalUrls });
    var externalScripts = (fetchedResp && fetchedResp.sources) || [];

    if (!externalScripts.length && inv.externalUrls.length && (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.id)) {
      var localFetched = await Promise.all(
        inv.externalUrls.slice(0, 28).map(function (u) {
          return fetch(u)
            .then(function (r) { return r.ok ? r.text() : ""; })
            .then(function (t) { return t ? { url: u, text: t } : null; })
            .catch(function () { return null; });
        })
      );
      externalScripts = localFetched.filter(Boolean);
    }

    var allScripts = inv.inlineScripts.concat(externalScripts);

    var acc = {
      astParsedCount: 0,
      unpackedWebpackModulesCount: 0,
      unpackedModules: [],
      domainAlgorithms: [],
      seenDomainFnNames: new Set(),
      endpoints: new Map(),
      routes: new Set(),
      graphqlOps: new Map(),
      lazyChunks: new Set(),
      actionTypes: new Set(),
      permissionChecks: new Set(),
      validationSchemas: [],
      sourceMapCandidates: []
    };

    // Time-sliced AST loop so 70+ bundles never stall the live editor's UI frame rate!
    for (var i = 0; i < allScripts.length; i++) {
      analyzeSingleScriptAst(allScripts[i], acc);
      if (i % 5 === 4) {
        await new Promise(function (r) { setTimeout(r, 0); });
      }
    }

    var newlyDiscoveredChunks = Array.from(acc.lazyChunks).filter(function (u) {
      return inv.externalUrls.indexOf(u) === -1;
    }).slice(0, 22);

    var prefetchedLazyCount = 0;
    if (newlyDiscoveredChunks.length > 0) {
      var lazyResp = await sendSwMessage({ type: "FETCH_SCRIPT_SOURCES", urls: newlyDiscoveredChunks });
      var lazyScripts = (lazyResp && lazyResp.sources) || [];
      prefetchedLazyCount = lazyScripts.length;
      for (var j = 0; j < lazyScripts.length; j++) {
        analyzeSingleScriptAst(lazyScripts[j], acc);
        allScripts.push(lazyScripts[j]);
        if (j % 5 === 4) {
          await new Promise(function (r) { setTimeout(r, 0); });
        }
      }
    }

    cdpScripts.forEach(function (cs) {
      if (cs && cs.sourceMapURL && cs.url && /^https?:/i.test(cs.url) && acc.sourceMapCandidates.length < 22) {
        try {
          var resolvedMap = new URL(cs.sourceMapURL, cs.url).href;
          if (!acc.sourceMapCandidates.some(function (c) { return c.mapUrl === resolvedMap; })) {
            acc.sourceMapCandidates.push({ scriptUrl: cs.url, mapUrl: resolvedMap });
          }
        } catch (_) {}
      }
    });

    var sourceMapRecovery = { recoveredFilePaths: [], recoveredKeyModules: [] };
    if (acc.sourceMapCandidates.length > 0) {
      var smRes = await sendSwMessage({ type: "FETCH_SOURCEMAPS", candidates: acc.sourceMapCandidates });
      if (smRes) sourceMapRecovery = smRes;
    }

    var slicedClosures = sliceHandlerClosures(appFunctions, allScripts);

    return {
      scriptsAnalyzedCount: allScripts.length,
      inlineScriptCount: inv.inlineScripts.length,
      externalBundleCount: externalScripts.length,
      prefetchedLazyChunkCount: prefetchedLazyCount,
      astParsedCount: acc.astParsedCount,
      unpackedWebpackModulesCount: acc.unpackedWebpackModulesCount,
      unpackedBusinessModules: acc.unpackedModules,
      extractedDomainAlgorithms: acc.domainAlgorithms,
      discoveredEndpoints: Array.from(acc.endpoints.values()),
      discoveredClientRoutes: Array.from(acc.routes),
      discoveredGraphqlOperations: Array.from(acc.graphqlOps.values()),
      discoveredLazyChunkUrls: Array.from(acc.lazyChunks),
      stateActionTypes: Array.from(acc.actionTypes),
      permissionAndFlagChecks: Array.from(acc.permissionChecks),
      validationSchemas: acc.validationSchemas,
      sourceMapRecovery: sourceMapRecovery,
      slicedClosures: slicedClosures
    };
  }

  NS.AstBundleAnalyzer = {
    version: "2.0.0",
    runFullAstAndBundleAnalysis: runFullAstAndBundleAnalysis,
    sliceHandlerClosures: sliceHandlerClosures,
    parseAstSafe: parseAstSafe
  };
})();
