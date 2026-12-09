// ExactApp Cloner v1.0 — Server-Side & Client-Server Protocol, Schema & Database Reconstructor
//
// Synthesizes captured live traffic (CDP + MAIN-world Fetch/XHR/WebSocket/SSE), SSR hydration payloads,
// IndexedDB/LocalStorage, TanStack Query caches, and AST-discovered bundle endpoints into:
// 1. Parameterized REST API Specs (OpenAPI 3.1 style) + Merged TypeScript Interfaces + Zod Validators
// 2. Reconstructed GraphQL `.graphql` SDL Schema (Queries, Mutations, Subscriptions, Object Types)
// 3. Next.js RSC Flight (`text/x-component`) + Server Actions (`Next-Action`) + tRPC Procedure Specs
// 4. Bidirectional WebSocket & SSE Streaming Protocol Specs (Agentic / Multiplayer / CRDT)
// 5. Inferred Backend Database Schema (Prisma / Postgres tables, columns, relations) & Auth/RBAC Rules

(function () {
  var NS = (globalThis.__ExactApp = globalThis.__ExactApp || {});
  if (NS.ProtocolSynthesizer && NS.ProtocolSynthesizer.version === "1.0.0") return;

  var UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  var OBJECT_ID_RE = /^[0-9a-f]{24}$/i;
  var NUMERIC_ID_RE = /^\d+$/;
  var NANO_ID_RE = /^(?:[a-z]{2,6}_)?[A-Za-z0-9_-]{14,36}$/;

  function parameterizePath(rawUrl) {
    var parsed;
    try {
      parsed = new URL(rawUrl, location.href);
    } catch (_) {
      return { origin: location.origin, pathPattern: String(rawUrl || "/"), queryKeys: [] };
    }
    var segments = parsed.pathname.split("/").filter(Boolean);
    var norm = segments.map(function (seg, idx) {
      if (seg.indexOf(":") === 0 || (seg[0] === "[" && seg[seg.length - 1] === "]")) return seg;
      if (UUID_RE.test(seg)) return ":uuid";
      if (OBJECT_ID_RE.test(seg)) return ":objectId";
      if (NUMERIC_ID_RE.test(seg)) return ":id";
      // Prefixed IDs like `proj_89ab23...`, `usr_...`, `ws_...` or high-entropy NanoIDs
      if (/^(?:usr|org|ws|proj|doc|node|item|task| team|run|msg|chat|sess)_[A-Za-z0-9]{6,}$/i.test(seg)) {
        return ":" + seg.split("_")[0].toLowerCase() + "Id";
      }
      if (idx > 0 && NANO_ID_RE.test(seg) && /[0-9]/.test(seg) && /[A-Za-z]/.test(seg) && seg.length >= 16) {
        var prev = segments[idx - 1].replace(/s$/, "");
        return ":" + (prev.replace(/[^a-zA-Z0-9]/g, "") || "resource") + "Id";
      }
      return seg;
    });
    var queryKeys = [];
    parsed.searchParams.forEach(function (_v, k) {
      if (queryKeys.indexOf(k) === -1 && queryKeys.length < 20) queryKeys.push(k);
    });
    return {
      origin: parsed.origin,
      pathPattern: "/" + norm.join("/"),
      queryKeys: queryKeys
    };
  }

  function tryParseJson(raw) {
    if (!raw || typeof raw !== "string") return null;
    var trimmed = raw.trim();
    if (!trimmed) return null;
    // Strip trailing truncation comment if added by redactor
    var commentIdx = trimmed.lastIndexOf("\n/* ...truncated");
    if (commentIdx !== -1) trimmed = trimmed.slice(0, commentIdx).trim();
    if (trimmed[0] !== "{" && trimmed[0] !== "[") return null;
    try {
      return JSON.parse(trimmed);
    } catch (_) {
      return null;
    }
  }

  // Recursive JSON shape -> TypeScript type descriptor (`quicktype`-inspired)
  function inferShapeDescriptor(val, depth) {
    if (depth === undefined) depth = 0;
    if (val === null) return { kind: "null" };
    if (val === undefined) return { kind: "undefined" };
    var t = typeof val;
    if (t === "boolean") return { kind: "boolean" };
    if (t === "number") return { kind: Number.isInteger(val) ? "integer" : "number" };
    if (t === "string") {
      if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(val)) return { kind: "string", format: "iso-datetime" };
      if (UUID_RE.test(val)) return { kind: "string", format: "uuid" };
      if (/^https?:\/\//.test(val)) return { kind: "string", format: "url" };
      if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(val)) return { kind: "string", format: "email" };
      return { kind: "string" };
    }
    if (depth >= 5) return { kind: "any" };

    if (Array.isArray(val)) {
      if (val.length === 0) return { kind: "array", elem: { kind: "unknown" } };
      var mergedElem = inferShapeDescriptor(val[0], depth + 1);
      for (var i = 1; i < Math.min(val.length, 8); i++) {
        mergedElem = mergeShapeDescriptors(mergedElem, inferShapeDescriptor(val[i], depth + 1));
      }
      return { kind: "array", elem: mergedElem };
    }

    if (t === "object") {
      var fields = {};
      var keys = Object.keys(val).slice(0, 45);
      for (var k = 0; k < keys.length; k++) {
        var key = keys[k];
        fields[key] = {
          optional: false,
          shape: inferShapeDescriptor(val[key], depth + 1)
        };
      }
      return { kind: "object", fields: fields };
    }
    return { kind: "unknown" };
  }

  function mergeShapeDescriptors(a, b) {
    if (!a) return b;
    if (!b) return a;
    if (a.kind === "unknown") return b;
    if (b.kind === "unknown") return a;
    if (a.kind === b.kind) {
      if (a.kind === "array") {
        return { kind: "array", elem: mergeShapeDescriptors(a.elem, b.elem) };
      }
      if (a.kind === "object") {
        var mergedFields = {};
        var allKeys = new Set(Object.keys(a.fields || {}).concat(Object.keys(b.fields || {})));
        allKeys.forEach(function (k) {
          var fa = a.fields[k];
          var fb = b.fields[k];
          if (fa && fb) {
            mergedFields[k] = {
              optional: Boolean(fa.optional || fb.optional),
              shape: mergeShapeDescriptors(fa.shape, fb.shape)
            };
          } else if (fa) {
            mergedFields[k] = { optional: true, shape: fa.shape };
          } else if (fb) {
            mergedFields[k] = { optional: true, shape: fb.shape };
          }
        });
        return { kind: "object", fields: mergedFields };
      }
      return a;
    }
    if ((a.kind === "integer" && b.kind === "number") || (a.kind === "number" && b.kind === "integer")) {
      return { kind: "number" };
    }
    // Nullable union
    var unionTypes = [];
    function collect(s) {
      if (s.kind === "union") s.variants.forEach(collect);
      else if (!unionTypes.some(function (u) { return u.kind === s.kind; })) unionTypes.push(s);
    }
    collect(a);
    collect(b);
    return { kind: "union", variants: unionTypes };
  }

  function shapeToTypeScript(shape, indent) {
    indent = indent || "";
    if (!shape) return "unknown";
    if (shape.kind === "string") {
      return shape.format ? "string /* " + shape.format + " */" : "string";
    }
    if (shape.kind === "integer" || shape.kind === "number") return "number";
    if (shape.kind === "boolean") return "boolean";
    if (shape.kind === "null") return "null";
    if (shape.kind === "undefined") return "undefined";
    if (shape.kind === "any" || shape.kind === "unknown") return "unknown";
    if (shape.kind === "union") {
      return shape.variants.map(function (v) { return shapeToTypeScript(v, indent); }).join(" | ");
    }
    if (shape.kind === "array") {
      var inner = shapeToTypeScript(shape.elem, indent);
      return shape.elem && shape.elem.kind === "union" ? "Array<" + inner + ">" : inner + "[]";
    }
    if (shape.kind === "object") {
      var keys = Object.keys(shape.fields || {});
      if (!keys.length) return "Record<string, unknown>";
      var nextIndent = indent + "  ";
      var lines = keys.map(function (k) {
        var f = shape.fields[k];
        var safeKey = /^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k);
        return nextIndent + safeKey + (f.optional ? "?: " : ": ") + shapeToTypeScript(f.shape, nextIndent) + ";";
      });
      return "{\n" + lines.join("\n") + "\n" + indent + "}";
    }
    return "unknown";
  }

  function shapeToZod(shape) {
    if (!shape) return "z.unknown()";
    if (shape.kind === "string") {
      if (shape.format === "uuid") return "z.string().uuid()";
      if (shape.format === "email") return "z.string().email()";
      if (shape.format === "url") return "z.string().url()";
      if (shape.format === "iso-datetime") return "z.string().datetime()";
      return "z.string()";
    }
    if (shape.kind === "integer") return "z.number().int()";
    if (shape.kind === "number") return "z.number()";
    if (shape.kind === "boolean") return "z.boolean()";
    if (shape.kind === "null") return "z.null()";
    if (shape.kind === "array") return "z.array(" + shapeToZod(shape.elem) + ")";
    if (shape.kind === "union") {
      var nonNull = shape.variants.filter(function (v) { return v.kind !== "null"; });
      var hasNull = nonNull.length !== shape.variants.length;
      var base =
        nonNull.length === 1
          ? shapeToZod(nonNull[0])
          : "z.union([" + nonNull.map(shapeToZod).join(", ") + "])";
      return hasNull ? base + ".nullable()" : base;
    }
    if (shape.kind === "object") {
      var keys = Object.keys(shape.fields || {});
      if (!keys.length) return "z.record(z.unknown())";
      var props = keys.map(function (k) {
        var f = shape.fields[k];
        var safeKey = /^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k);
        return safeKey + ": " + shapeToZod(f.shape) + (f.optional ? ".optional()" : "");
      });
      return "z.object({ " + props.join(", ") + " })";
    }
    return "z.unknown()";
  }

  function toPascalCase(str) {
    return (
      String(str || "Entity")
        .replace(/[^a-zA-Z0-9]+/g, " ")
        .trim()
        .split(/\s+/)
        .map(function (w) {
          return w ? w[0].toUpperCase() + w.slice(1) : "";
        })
        .join("") || "Entity"
    );
  }

  // Infer normalized Backend Database Tables (Prisma / SQL models) from observed API/Store domain objects!
  function inferDatabaseModelsFromEntities(entityCandidates) {
    var modelsByName = new Map();

    function considerObject(hintName, obj) {
      if (!obj || typeof obj !== "object" || Array.isArray(obj)) return;
      var keys = Object.keys(obj);
      // Domain entities typically carry an `id` / `uuid` / `_id` / `slug` plus 2+ domain attributes
      var hasPrimaryKey = keys.some(function (k) {
        return /^(id|_id|uuid|slug|[a-z]+Id|[a-z]+_id)$/i.test(k);
      });
      if (!hasPrimaryKey || keys.length < 3) return;

      var singular = toPascalCase(hintName.replace(/ies$/i, "y").replace(/s$/i, ""));
      if (/^(Data|Result|Response|Payload|Node|Edge|Item)s?$/i.test(singular) && obj.__typename) {
        singular = toPascalCase(obj.__typename);
      } else if (obj.__typename) {
        singular = toPascalCase(obj.__typename);
      }
      if (singular.length < 2 || /^(Error|Meta|PageInfo|Pagination)$/i.test(singular)) return;

      var shape = inferShapeDescriptor(obj, 1);
      var existing = modelsByName.get(singular);
      if (existing) {
        existing.shape = mergeShapeDescriptors(existing.shape, shape);
        existing.sampleCount++;
      } else if (modelsByName.size < 28) {
        modelsByName.set(singular, {
          modelName: singular,
          sampleCount: 1,
          shape: shape
        });
      }
    }

    entityCandidates.forEach(function (cand) {
      var val = cand.data;
      if (!val || typeof val !== "object") return;
      if (Array.isArray(val)) {
        if (val[0] && typeof val[0] === "object") considerObject(cand.hint, val[0]);
      } else {
        considerObject(cand.hint, val);
        // Unwrap common API envelopes (`{ data: [...], items: [...], projects: [...] }`)
        Object.keys(val).forEach(function (k) {
          var child = val[k];
          if (Array.isArray(child) && child[0] && typeof child[0] === "object") {
            considerObject(k, child[0]);
          } else if (child && typeof child === "object" && !Array.isArray(child)) {
            considerObject(k === "data" ? cand.hint : k, child);
          }
        });
      }
    });

    var models = [];
    modelsByName.forEach(function (m) {
      var columns = [];
      var relations = [];
      var fields = (m.shape && m.shape.fields) || {};
      Object.keys(fields).forEach(function (col) {
        var sh = fields[col].shape;
        var colType = sh.kind;
        if (sh.kind === "string" && sh.format) colType = "string (" + sh.format + ")";
        else if (sh.kind === "union") {
          colType = sh.variants.map(function (v) { return v.kind; }).join(" | ");
        } else if (sh.kind === "array") {
          colType = "jsonb / relation[]";
        } else if (sh.kind === "object") {
          colType = "jsonb";
        }
        var isPk = /^(id|_id|uuid)$/i.test(col);
        var fkMatch = /^([a-zA-Z0-9]+?)(?:Id|_id)$/.exec(col);
        if (fkMatch && !isPk) {
          relations.push(col + " -> " + toPascalCase(fkMatch[1]) + ".id");
        }
        columns.push({
          name: col,
          type: colType,
          primaryKey: isPk || undefined,
          nullableOrOptional: fields[col].optional || colType.indexOf("null") !== -1 || undefined
        });
      });
      models.push({
        tableName: m.modelName,
        observedSamples: m.sampleCount,
        columns: columns,
        foreignKeyRelations: relations.length ? relations : undefined,
        typescriptInterface: "interface " + m.modelName + " " + shapeToTypeScript(m.shape, "")
      });
    });
    return models;
  }

  function synthesizeAllProtocols(inputs) {
    inputs = inputs || {};
    var cdpNetwork = inputs.cdpNetwork || [];
    var bridgeNetwork = inputs.bridgeNetwork || [];
    var cdpWs = inputs.cdpWs || [];
    var bridgeWs = inputs.bridgeWs || [];
    var cdpSse = inputs.cdpSse || [];
    var bridgeSse = inputs.bridgeSse || [];
    var astData = inputs.astData || {};
    var metaFramework = inputs.metaFramework || {};
    var frameworkAndStores = inputs.frameworkAndStores || {};
    var indexedDb = inputs.indexedDb || [];
    var authMechanisms = new Set(inputs.authMechanisms || []);

    // Deduplicate CDP + MAIN-world network entries (prefer CDP because it includes full response bodies & initiator stacks)
    var combinedNet = [];
    var seenNetSig = new Set();
    cdpNetwork.concat(bridgeNetwork).forEach(function (entry) {
      if (!entry || !entry.url) return;
      if (/^chrome-extension:|^data:/i.test(entry.url)) return;
      if (/\.(?:png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|eot|css|m?js|cjs|map|svg)(?:\?|$)/i.test(entry.url)) return;
      var sig = (entry.method || "GET") + "|" + entry.url + "|" + (entry.status || "") + "|" + String(entry.requestBody || "").slice(0, 80);
      if (seenNetSig.has(sig)) {
        // Enrich missing responseBody if the duplicate has it
        return;
      }
      seenNetSig.add(sig);
      combinedNet.push(entry);
    });

    var restClusters = new Map();
    var graphqlOps = new Map();
    var serverActionsAndRsc = [];
    var trpcProcedures = new Map();
    var entityCandidates = [];

    combinedNet.forEach(function (entry) {
      var headers = entry.requestHeaders || {};
      var nextActionId = headers["Next-Action"] || headers["next-action"];
      var isRsc =
        Boolean(headers["RSC"] || headers["rsc"]) ||
        /_rsc=/.test(entry.url) ||
        /text\/x-component/i.test(entry.mimeType || "");

      // 1. Next.js Server Actions & RSC Flight Requests
      if (nextActionId || isRsc) {
        if (serverActionsAndRsc.length < 40) {
          serverActionsAndRsc.push({
            kind: nextActionId ? "Next.js Server Action (RPC)" : "Next.js RSC Flight Navigation",
            actionId: nextActionId || undefined,
            method: entry.method,
            routeUrl: parameterizePath(entry.url).pathPattern,
            status: entry.status,
            requestPayloadPreview: entry.requestBody ? entry.requestBody.slice(0, 900) : undefined,
            responseFlightPreview: entry.responseBody ? entry.responseBody.slice(0, 1100) : undefined
          });
        }
        if (nextActionId) authMechanisms.add("Next.js Server Action RPC (`Next-Action` header)");
        return;
      }

      // 2. GraphQL Requests
      var reqJson = tryParseJson(entry.requestBody);
      var respJson = tryParseJson(entry.responseBody);
      var isGraphql =
        /\/graphql|\/gql(?:\?|$)/i.test(entry.url) ||
        Boolean(reqJson && typeof reqJson.query === "string" && /\b(query|mutation|subscription)\b/.test(reqJson.query));

      if (isGraphql) {
        var batch = Array.isArray(reqJson) ? reqJson : [reqJson || {}];
        var respBatch = Array.isArray(respJson) ? respJson : [respJson || {}];
        batch.forEach(function (gReq, idx) {
          if (!gReq) return;
          var qText = String(gReq.query || "");
          var opMatch = /\b(query|mutation|subscription)\s+([A-Za-z0-9_]+)/.exec(qText);
          var opType = opMatch ? opMatch[1] : qText.indexOf("mutation") !== -1 ? "mutation" : "query";
          var opName = gReq.operationName || (opMatch && opMatch[2]) || "AnonymousGraphQLOp";
          var key = opType + ":" + opName;
          var gExisting = graphqlOps.get(key);
          var varShape = gReq.variables ? inferShapeDescriptor(gReq.variables, 0) : null;
          var gRespData = respBatch[idx] && respBatch[idx].data ? respBatch[idx].data : null;
          var dataShape = gRespData ? inferShapeDescriptor(gRespData, 0) : null;

          if (gRespData) {
            Object.keys(gRespData).forEach(function (rootField) {
              entityCandidates.push({ hint: rootField, data: gRespData[rootField] });
            });
          }

          if (gExisting) {
            gExisting.callCount++;
            if (varShape) gExisting.variablesShape = mergeShapeDescriptors(gExisting.variablesShape, varShape);
            if (dataShape) gExisting.responseShape = mergeShapeDescriptors(gExisting.responseShape, dataShape);
          } else if (graphqlOps.size < 80) {
            graphqlOps.set(key, {
              operationType: opType,
              operationName: opName,
              callCount: 1,
              endpoint: parameterizePath(entry.url).pathPattern,
              queryPreview: qText ? qText.replace(/\s+/g, " ").slice(0, 750) : undefined,
              variablesShape: varShape,
              responseShape: dataShape
            });
          }
        });
        return;
      }

      // 3. tRPC Procedures (`/api/trpc/project.list,user.me`)
      var trpcMatch = /\/trpc\/([^?]+)/i.exec(entry.url);
      if (trpcMatch) {
        var procs = trpcMatch[1].split(",");
        procs.forEach(function (procName) {
          if (!trpcProcedures.has(procName) && trpcProcedures.size < 60) {
            trpcProcedures.set(procName, {
              procedure: procName,
              kind: entry.method === "GET" ? "query" : "mutation",
              status: entry.status,
              inputPreview: entry.requestBody ? entry.requestBody.slice(0, 600) : undefined,
              outputShape: respJson ? shapeToTypeScript(inferShapeDescriptor(respJson, 0), "") : undefined
            });
          }
        });
        return;
      }

      // 4. Standard REST / JSON / HTTP API Endpoints
      var paramInfo = parameterizePath(entry.url);
      var clusterKey = (entry.method || "GET") + " " + paramInfo.pathPattern;
      var reqShape = reqJson ? inferShapeDescriptor(reqJson, 0) : null;
      var resShape = respJson ? inferShapeDescriptor(respJson, 0) : null;

      if (respJson) {
        var lastSeg = paramInfo.pathPattern.split("/").filter(function (s) { return s && s[0] !== ":"; }).pop() || "Resource";
        entityCandidates.push({ hint: lastSeg, data: respJson });
      }

      var cluster = restClusters.get(clusterKey);
      if (cluster) {
        cluster.callCount++;
        if (entry.status && cluster.statuses.indexOf(entry.status) === -1) cluster.statuses.push(entry.status);
        paramInfo.queryKeys.forEach(function (qk) {
          if (cluster.queryParams.indexOf(qk) === -1) cluster.queryParams.push(qk);
        });
        if (reqShape) cluster.requestShape = mergeShapeDescriptors(cluster.requestShape, reqShape);
        if (resShape) cluster.responseShape = mergeShapeDescriptors(cluster.responseShape, resShape);
      } else if (restClusters.size < 140) {
        restClusters.set(clusterKey, {
          method: entry.method || "GET",
          origin: paramInfo.origin,
          pathPattern: paramInfo.pathPattern,
          queryParams: paramInfo.queryKeys,
          statuses: entry.status ? [entry.status] : [],
          mimeType: entry.mimeType || "",
          callCount: 1,
          observedLive: true,
          initiator: entry.initiator || undefined,
          authSignals: entry.authSignals || [],
          requestShape: reqShape,
          responseShape: resShape,
          rawResponsePreview: !respJson && entry.responseBody ? entry.responseBody.slice(0, 500) : undefined
        });
      }
    });

    // Merge AST-discovered static bundle endpoints that have NOT been hit at runtime yet!
    (astData.discoveredEndpoints || []).forEach(function (ep) {
      var pInfo = parameterizePath(ep.endpoint);
      var method = ep.methodHint && ep.methodHint !== "UNKNOWN" ? ep.methodHint : "GET/POST";
      var alreadyCovered = false;
      restClusters.forEach(function (cl) {
        if (cl.pathPattern === pInfo.pathPattern) alreadyCovered = true;
      });
      if (!alreadyCovered && restClusters.size < 180) {
        restClusters.set(method + " " + pInfo.pathPattern, {
          method: method,
          origin: pInfo.origin,
          pathPattern: pInfo.pathPattern,
          queryParams: pInfo.queryKeys,
          statuses: [],
          callCount: 0,
          observedLive: false,
          discoveredStaticallyInBundle: ep.discoveredIn
        });
      }
    });

    // Merge AST-discovered GraphQL operations that weren't executed live yet
    (astData.discoveredGraphqlOperations || []).forEach(function (gop) {
      var key = gop.operationType + ":" + gop.operationName;
      if (!graphqlOps.has(key) && graphqlOps.size < 100) {
        graphqlOps.set(key, {
          operationType: gop.operationType,
          operationName: gop.operationName,
          callCount: 0,
          observedLive: false,
          queryPreview: gop.signature,
          discoveredStaticallyInBundle: gop.discoveredIn
        });
      }
    });

    // Enrich entityCandidates from TanStack Query cache & SSR `__NEXT_DATA__`
    if (frameworkAndStores.externalStores) {
      frameworkAndStores.externalStores.forEach(function (st) {
        if (st.cachedQueries) {
          st.cachedQueries.forEach(function (cq) {
            var hint = Array.isArray(cq.queryKey) ? String(cq.queryKey[0] || "QueryEntity") : "QueryEntity";
            if (cq.dataSample) entityCandidates.push({ hint: hint, data: cq.dataSample });
          });
        } else if (st.stateSlice) {
          Object.keys(st.stateSlice).forEach(function (k) {
            entityCandidates.push({ hint: k, data: st.stateSlice[k] });
          });
        }
      });
    }
    if (metaFramework.ssrBootstrapData && metaFramework.ssrBootstrapData.nextData && metaFramework.ssrBootstrapData.nextData.pagePropsPreview) {
      var pp = metaFramework.ssrBootstrapData.nextData.pagePropsPreview;
      Object.keys(pp).forEach(function (k) {
        entityCandidates.push({ hint: k, data: pp[k] });
      });
    }

    // Format REST endpoints with TypeScript & Zod contracts
    var restEndpoints = [];
    restClusters.forEach(function (cl) {
      restEndpoints.push({
        method: cl.method,
        path: cl.pathPattern,
        origin: cl.origin !== location.origin ? cl.origin : "same-origin",
        observedLive: cl.observedLive,
        callCount: cl.callCount,
        statuses: cl.statuses,
        queryParams: cl.queryParams.length ? cl.queryParams : undefined,
        initiator: cl.initiator,
        discoveredInBundle: cl.discoveredStaticallyInBundle,
        requestTypeScript: cl.requestShape ? shapeToTypeScript(cl.requestShape, "") : undefined,
        requestZod: cl.requestShape ? shapeToZod(cl.requestShape) : undefined,
        responseTypeScript: cl.responseShape ? shapeToTypeScript(cl.responseShape, "") : undefined,
        responseZod: cl.responseShape ? shapeToZod(cl.responseShape) : undefined,
        rawResponsePreview: cl.rawResponsePreview
      });
    });

    // Format GraphQL operations & synthesized SDL
    var graphqlList = [];
    var sdlLines = [];
    var queryFields = [];
    var mutationFields = [];
    var subscriptionFields = [];

    graphqlOps.forEach(function (g) {
      var varTs = g.variablesShape ? shapeToTypeScript(g.variablesShape, "") : null;
      var resTs = g.responseShape ? shapeToTypeScript(g.responseShape, "") : null;
      graphqlList.push({
        operationType: g.operationType,
        operationName: g.operationName,
        callCount: g.callCount,
        queryPreview: g.queryPreview,
        variablesTypeScript: varTs || undefined,
        responseTypeScript: resTs || undefined,
        discoveredInBundle: g.discoveredStaticallyInBundle
      });
      var fieldSig = "  " + g.operationName + (varTs ? "(input: " + g.operationName + "Variables)" : "") + ": " + g.operationName + "Payload";
      if (g.operationType === "mutation") mutationFields.push(fieldSig);
      else if (g.operationType === "subscription") subscriptionFields.push(fieldSig);
      else queryFields.push(fieldSig);
    });
    if (queryFields.length) sdlLines.push("type Query {\n" + queryFields.join("\n") + "\n}");
    if (mutationFields.length) sdlLines.push("type Mutation {\n" + mutationFields.join("\n") + "\n}");
    if (subscriptionFields.length) sdlLines.push("type Subscription {\n" + subscriptionFields.join("\n") + "\n}");

    // Synthesize WebSocket & SSE Realtime Protocols
    var allWs = cdpWs.concat(bridgeWs);
    var wsChannels = new Map();
    allWs.forEach(function (frame) {
      if (!frame || !frame.payload) return;
      var parsed = tryParseJson(frame.payload);
      var msgType =
        (parsed && (parsed.type || parsed.event || parsed.action || parsed.op || parsed.method || parsed.topic)) ||
        (frame.payload.slice(0, 2) === "42" ? "socket.io-event" : "raw-frame");
      var key = frame.direction + "|" + msgType;
      var ex = wsChannels.get(key);
      var shape = parsed ? inferShapeDescriptor(parsed, 0) : null;
      if (ex) {
        ex.count++;
        if (shape) ex.shape = mergeShapeDescriptors(ex.shape, shape);
      } else if (wsChannels.size < 45) {
        wsChannels.set(key, {
          url: frame.url,
          direction: frame.direction,
          messageType: String(msgType),
          count: 1,
          shape: shape,
          samplePayload: !parsed ? frame.payload.slice(0, 320) : undefined
        });
      }
    });

    var wsProtocolSpecs = [];
    wsChannels.forEach(function (ch) {
      wsProtocolSpecs.push({
        url: ch.url,
        direction: ch.direction,
        messageType: ch.messageType,
        frameCount: ch.count,
        payloadTypeScript: ch.shape ? shapeToTypeScript(ch.shape, "") : undefined,
        rawSample: ch.samplePayload
      });
    });

    var allSse = cdpSse.concat(bridgeSse);
    var sseEventTypes = new Map();
    allSse.forEach(function (ev) {
      if (!ev) return;
      var parsed = tryParseJson(ev.data);
      var evType = (parsed && (parsed.type || parsed.event)) || ev.eventName || "message";
      var ex = sseEventTypes.get(evType);
      var shape = parsed ? inferShapeDescriptor(parsed, 0) : null;
      if (ex) {
        ex.count++;
        if (shape) ex.shape = mergeShapeDescriptors(ex.shape, shape);
      } else if (sseEventTypes.size < 35) {
        sseEventTypes.set(evType, {
          url: ev.url,
          eventType: String(evType),
          count: 1,
          shape: shape,
          sampleData: !parsed && ev.data ? ev.data.slice(0, 320) : undefined
        });
      }
    });

    var sseSpecs = [];
    sseEventTypes.forEach(function (s) {
      sseSpecs.push({
        url: s.url,
        eventType: s.eventType,
        eventCount: s.count,
        payloadTypeScript: s.shape ? shapeToTypeScript(s.shape, "") : undefined,
        rawSample: s.sampleData
      });
    });

    var inferredDbModels = inferDatabaseModelsFromEntities(entityCandidates);

    return {
      authAndSecurityModel: {
        detectedAuthMechanisms: Array.from(authMechanisms),
        permissionChecksInClientCode: astData.permissionAndFlagChecks || [],
        validationSchemasInClientCode: astData.validationSchemas || []
      },
      restApiEndpoints: restEndpoints,
      graphqlOperations: graphqlList,
      reconstructedGraphqlSdl: sdlLines.join("\n\n"),
      nextjsServerActionsAndRsc: serverActionsAndRsc.concat(metaFramework.rscFlightPayloads || []),
      trpcProcedures: Array.from(trpcProcedures.values()),
      webSocketProtocols: wsProtocolSpecs,
      sseStreamProtocols: sseSpecs,
      inferredDatabaseSchema: inferredDbModels,
      indexedDbClientDatabases: indexedDb
    };
  }

  NS.ProtocolSynthesizer = {
    version: "1.0.0",
    synthesizeAllProtocols: synthesizeAllProtocols,
    parameterizePath: parameterizePath,
    inferShapeDescriptor: inferShapeDescriptor,
    shapeToTypeScript: shapeToTypeScript,
    shapeToZod: shapeToZod
  };
})();
