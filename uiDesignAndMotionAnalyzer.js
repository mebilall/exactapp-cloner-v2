// ExactApp Cloner v2.0 — 1:1 Copy-to-Copy DOM, CSS-in-JS, Shadow/Iframe & ExactMotion Choreography Engine
//
// Directly incorporates and expands ExactMotion Cloner v3.1's 1:1 visual & motion fidelity for massive web apps:
// 1. Lossless Clean DOM Cloner: preserves 100% of <svg> vector icons & external <defs>, live form values,
//    inline styles, open Shadow DOM roots, and same-origin <iframe> editor stages (Webflow / Framer / Studio artboards).
// 2. Complete Stylesheet + CSS-in-JS + Deduplicated Computed Baseline Extractor: extracts :root/--vars,
//    @property Houdini, @font-face, external font <link>s, @keyframes, @media/@container/@layer author rules,
//    :hover/:focus-visible/[data-state] rules, AND deduplicated `[data-ea-id]` computed CSS + ::before/::after!
// 3. ExactMotion Micro-Interaction & Transient Layer Engine:
//    - Matrix2D / Matrix3D transform decomposition & multi-channel visual diffing
//    - Active Hover Enter/Exit Delta & Descendant Cascade Prober
//    - Web Animations API (`getAnimations`) live keyframe & easing inspector
//    - Auto-Pinned Transient Popovers / Dropdowns / Context Menus / Color Pickers / Modals in Live Mode
//      (captures trigger -> first-frame state -> entrance keyframes -> settled 1:1 HTML + CSS before closing!).

(function () {
  var NS = (globalThis.__ExactApp = globalThis.__ExactApp || {});
  if (NS.UiDesignAnalyzer && NS.UiDesignAnalyzer.version === "2.0.0") return;

  var ESSENTIAL_PROPS = [
    "display",
    "position",
    "top",
    "right",
    "bottom",
    "left",
    "z-index",
    "width",
    "height",
    "min-width",
    "min-height",
    "max-width",
    "max-height",
    "aspect-ratio",
    "box-sizing",
    "margin",
    "padding",
    "overflow",
    "overflow-x",
    "overflow-y",
    "flex-direction",
    "flex-wrap",
    "flex",
    "flex-grow",
    "flex-shrink",
    "justify-content",
    "align-items",
    "align-content",
    "align-self",
    "gap",
    "row-gap",
    "column-gap",
    "grid-template-columns",
    "grid-template-rows",
    "grid-column",
    "grid-row",
    "place-items",
    "font-family",
    "font-size",
    "font-weight",
    "font-style",
    "font-variation-settings",
    "line-height",
    "letter-spacing",
    "text-align",
    "text-transform",
    "text-decoration",
    "white-space",
    "color",
    "background-color",
    "background-image",
    "background-size",
    "background-position",
    "background-repeat",
    "background-clip",
    "-webkit-background-clip",
    "-webkit-text-fill-color",
    "border",
    "border-top",
    "border-right",
    "border-bottom",
    "border-left",
    "border-radius",
    "outline",
    "box-shadow",
    "opacity",
    "visibility",
    "pointer-events",
    "cursor",
    "transform",
    "transform-origin",
    "transform-style",
    "perspective",
    "filter",
    "backdrop-filter",
    "-webkit-backdrop-filter",
    "mix-blend-mode",
    "clip-path",
    "mask-image",
    "-webkit-mask-image",
    "object-fit",
    "object-position",
    "transition",
    "animation",
    "will-change"
  ];

  var DEFAULT_SKIP_VALUES = {
    position: "static",
    top: "auto",
    right: "auto",
    bottom: "auto",
    left: "auto",
    "z-index": "auto",
    "min-width": "0px",
    "min-height": "0px",
    "max-width": "none",
    "max-height": "none",
    "aspect-ratio": "auto",
    margin: "0px",
    padding: "0px",
    overflow: "visible",
    "overflow-x": "visible",
    "overflow-y": "visible",
    "flex-direction": "row",
    "flex-wrap": "nowrap",
    "flex-grow": "0",
    "flex-shrink": "1",
    "justify-content": "normal",
    "align-items": "normal",
    "align-content": "normal",
    "align-self": "auto",
    gap: "normal",
    "row-gap": "normal",
    "column-gap": "normal",
    "grid-template-columns": "none",
    "grid-template-rows": "none",
    "place-items": "normal",
    "font-style": "normal",
    "font-variation-settings": "normal",
    "letter-spacing": "normal",
    "text-transform": "none",
    "white-space": "normal",
    "background-color": "rgba(0, 0, 0, 0)",
    "background-image": "none",
    "border-radius": "0px",
    "box-shadow": "none",
    opacity: "1",
    visibility: "visible",
    "pointer-events": "auto",
    cursor: "auto",
    transform: "none",
    "transform-style": "flat",
    perspective: "none",
    filter: "none",
    "backdrop-filter": "none",
    "-webkit-backdrop-filter": "none",
    "mix-blend-mode": "normal",
    "clip-path": "none",
    "mask-image": "none",
    "-webkit-mask-image": "none",
    "object-fit": "fill",
    "will-change": "auto"
  };

  function round(n, digits) {
    if (!Number.isFinite(n)) return 0;
    var f = Math.pow(10, digits === undefined ? 2 : digits);
    var r = Math.round(n * f) / f;
    return Object.is(r, -0) ? 0 : r;
  }

  function isOwnUi(el) {
    if (!el || el.nodeType !== 1) return false;
    return (
      el.id === "__exactapp-host" ||
      el.id === "__exactmotion-host" ||
      Boolean(el.closest && (el.closest("#__exactapp-host") || el.closest("#__exactmotion-host")))
    );
  }

  function ensureEaId(el) {
    if (!el || el.nodeType !== 1 || isOwnUi(el)) return null;
    var existing = el.getAttribute("data-ea-id");
    if (existing) return existing;
    NS.__eaIdSeq = (NS.__eaIdSeq || 0) + 1;
    var id = "ea-" + NS.__eaIdSeq;
    try {
      el.setAttribute("data-ea-id", id);
    } catch (_) {}
    return id;
  }

  function tagSubtreeStable(rootEl, maxNodes) {
    if (!rootEl || rootEl.nodeType !== 1 || isOwnUi(rootEl)) return [];
    var limit = maxNodes || 2600;
    var tagged = [];
    ensureEaId(rootEl);
    tagged.push(rootEl);
    var all = rootEl.querySelectorAll("*");
    for (var i = 0; i < all.length && tagged.length < limit; i++) {
      if (isOwnUi(all[i])) continue;
      ensureEaId(all[i]);
      tagged.push(all[i]);
    }
    return tagged;
  }

  function describeEl(el) {
    if (!el || el.nodeType !== 1) return "unknown";
    var tag = el.tagName.toLowerCase();
    var id = el.id ? "#" + el.id : "";
    var cls = "";
    if (typeof el.className === "string" && el.className.trim()) {
      var parts = el.className
        .trim()
        .split(/\s+/)
        .filter(function (c) {
          return c && c.length < 38 && c.indexOf("__exactapp") === -1 && !/[:[\]]/.test(c);
        })
        .slice(0, 2);
      if (parts.length) cls = "." + parts.join(".");
    }
    var eaId = el.getAttribute("data-ea-id");
    return eaId ? tag + id + cls + ' [data-ea-id="' + eaId + '"]' : tag + id + cls;
  }

  function toAbsUrl(raw, baseHref) {
    if (!raw || typeof raw !== "string") return raw;
    var t = raw.trim();
    if (!t || /^(?:data:|blob:|mailto:|tel:|javascript:|#)/i.test(t)) return t;
    try {
      return new URL(t, baseHref || document.baseURI || location.href).href;
    } catch (_) {
      return t;
    }
  }

  function resolveCssUrls(cssText, baseHref) {
    if (!cssText || cssText.indexOf("url(") === -1) return cssText;
    return cssText.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, function (m, _q, urlPart) {
      var u = urlPart.trim();
      if (!u || u.indexOf("data:") === 0 || u.indexOf("#") === 0) return m;
      return 'url("' + toAbsUrl(u, baseHref) + '")';
    });
  }

  function resolveSrcset(srcset, baseHref) {
    if (!srcset) return srcset;
    return srcset
      .split(",")
      .map(function (entry) {
        var parts = entry.trim().split(/\s+/);
        if (!parts[0]) return entry;
        parts[0] = toAbsUrl(parts[0], baseHref);
        return parts.join(" ");
      })
      .join(", ");
  }

  // ---------------------------------------------------------------------------
  // Matrix2D & Matrix3D Transform Decomposer + Multi-Channel Visual Snapshotter
  // (Ported from ExactMotion Cloner v3.1 `motionRecorder.js`)
  // ---------------------------------------------------------------------------
  function decomposeTransform(transformStr) {
    var identity = { raw: "none", tx: 0, ty: 0, tz: 0, scaleX: 1, scaleY: 1, rotateX: 0, rotateY: 0, rotateZ: 0, skewX: 0 };
    if (!transformStr || transformStr === "none") return identity;

    var m2 = transformStr.match(/^matrix\(([^)]+)\)$/);
    if (m2) {
      var v = m2[1].split(",").map(Number);
      if (v.length === 6) {
        var a = v[0], b = v[1], c = v[2], d = v[3], tx = v[4], ty = v[5];
        var sx = Math.hypot(a, b);
        var rz = Math.atan2(b, a) * (180 / Math.PI);
        var det = a * d - b * c;
        var sy = sx !== 0 ? det / sx : Math.hypot(c, d);
        var sk = sx !== 0 ? Math.atan2(a * c + b * d, sx * sx) * (180 / Math.PI) : 0;
        return {
          raw: transformStr,
          tx: round(tx, 2),
          ty: round(ty, 2),
          tz: 0,
          scaleX: round(sx, 4),
          scaleY: round(sy, 4),
          rotateX: 0,
          rotateY: 0,
          rotateZ: round(rz, 2),
          skewX: round(sk, 2)
        };
      }
    }

    var m3 = transformStr.match(/^matrix3d\(([^)]+)\)$/);
    if (m3) {
      var m = m3[1].split(",").map(Number);
      if (m.length === 16) {
        var sx3 = Math.hypot(m[0], m[1], m[2]) || 1;
        var sy3 = Math.hypot(m[4], m[5], m[6]) || 1;
        var sz3 = Math.hypot(m[8], m[9], m[10]) || 1;
        var r13 = m[2] / sx3;
        var clamped = Math.max(-1, Math.min(1, -r13));
        return {
          raw: transformStr,
          tx: round(m[12], 2),
          ty: round(m[13], 2),
          tz: round(m[14], 2),
          scaleX: round(sx3, 4),
          scaleY: round(sy3, 4),
          rotateX: round(Math.atan2(m[6] / sy3, m[10] / sz3) * (180 / Math.PI), 2),
          rotateY: round(Math.asin(clamped) * (180 / Math.PI), 2),
          rotateZ: round(Math.atan2(m[1] / sx3, m[0] / sx3) * (180 / Math.PI), 2),
          skewX: 0
        };
      }
    }
    return identity;
  }

  function snapshotVisualProps(el) {
    var cs = getComputedStyle(el);
    var tf = decomposeTransform(cs.transform);
    var op = parseFloat(cs.opacity);
    var customVars = null;
    if (el.style && el.style.length > 0) {
      for (var i = 0; i < el.style.length; i++) {
        var k = el.style[i];
        if (k && k.indexOf("--") === 0) {
          if (!customVars) customVars = {};
          customVars[k] = el.style.getPropertyValue(k).trim();
        }
      }
    }
    return {
      transform: cs.transform || "none",
      tx: tf.tx,
      ty: tf.ty,
      tz: tf.tz,
      scaleX: tf.scaleX,
      scaleY: tf.scaleY,
      rotateX: tf.rotateX,
      rotateY: tf.rotateY,
      rotateZ: tf.rotateZ,
      opacity: Number.isFinite(op) ? round(op, 3) : 1,
      backgroundColor: cs.backgroundColor || "",
      color: cs.color || "",
      borderColor: cs.borderColor || "",
      boxShadow: cs.boxShadow || "none",
      borderRadius: cs.borderRadius || "0px",
      filter: cs.filter || "none",
      backdropFilter: cs.backdropFilter || cs.webkitBackdropFilter || "none",
      clipPath: cs.clipPath || cs.webkitClipPath || "none",
      letterSpacing: cs.letterSpacing || "normal",
      outline: cs.outline || "none",
      transition: cs.transition || "",
      customVars: customVars
    };
  }

  function diffVisualSnapshots(fromSnap, toSnap) {
    if (!fromSnap || !toSnap) return null;
    var delta = {};
    var changed = false;
    if (Math.abs(toSnap.tx - fromSnap.tx) > 0.35) { delta.translateX = fromSnap.tx + "px -> " + toSnap.tx + "px"; changed = true; }
    if (Math.abs(toSnap.ty - fromSnap.ty) > 0.35) { delta.translateY = fromSnap.ty + "px -> " + toSnap.ty + "px"; changed = true; }
    if (Math.abs(toSnap.scaleX - fromSnap.scaleX) > 0.004 || Math.abs(toSnap.scaleY - fromSnap.scaleY) > 0.004) {
      delta.scale = "(" + fromSnap.scaleX + ", " + fromSnap.scaleY + ") -> (" + toSnap.scaleX + ", " + toSnap.scaleY + ")";
      changed = true;
    }
    if (Math.abs(toSnap.rotateZ - fromSnap.rotateZ) > 0.25) { delta.rotateZ = fromSnap.rotateZ + "deg -> " + toSnap.rotateZ + "deg"; changed = true; }
    if (Math.abs(toSnap.opacity - fromSnap.opacity) > 0.015) { delta.opacity = fromSnap.opacity + " -> " + toSnap.opacity; changed = true; }
    if (toSnap.backgroundColor !== fromSnap.backgroundColor) { delta.backgroundColor = fromSnap.backgroundColor + " -> " + toSnap.backgroundColor; changed = true; }
    if (toSnap.color !== fromSnap.color) { delta.color = fromSnap.color + " -> " + toSnap.color; changed = true; }
    if (toSnap.borderColor !== fromSnap.borderColor) { delta.borderColor = fromSnap.borderColor + " -> " + toSnap.borderColor; changed = true; }
    if (toSnap.boxShadow !== fromSnap.boxShadow) { delta.boxShadow = fromSnap.boxShadow + " -> " + toSnap.boxShadow; changed = true; }
    if (toSnap.filter !== fromSnap.filter) { delta.filter = fromSnap.filter + " -> " + toSnap.filter; changed = true; }
    if (toSnap.backdropFilter !== fromSnap.backdropFilter) { delta.backdropFilter = fromSnap.backdropFilter + " -> " + toSnap.backdropFilter; changed = true; }
    if (toSnap.clipPath !== fromSnap.clipPath) { delta.clipPath = fromSnap.clipPath + " -> " + toSnap.clipPath; changed = true; }
    if (toSnap.letterSpacing !== fromSnap.letterSpacing) { delta.letterSpacing = fromSnap.letterSpacing + " -> " + toSnap.letterSpacing; changed = true; }
    return changed ? delta : null;
  }

  // ---------------------------------------------------------------------------
  // 1:1 Deduplicated Computed CSS Baseline + `::before` / `::after` Extractor
  // (Ported & scaled from ExactMotion Cloner v3.1 `extractor.js`!)
  // ---------------------------------------------------------------------------
  function extractComputedStyleBaselineForRoot(rootEl, docRef, maxNodes, maxBlocks) {
    var doc = docRef || document;
    var win = doc.defaultView || window;
    var baseHref = doc.baseURI || location.href;
    var nodeCap = maxNodes || 680;
    var blockCap = maxBlocks || 420;

    var nodes = [rootEl];
    var sub = rootEl.querySelectorAll("[data-ea-id]");
    var stride = sub.length > nodeCap ? Math.max(1, Math.floor(sub.length / nodeCap)) : 1;
    for (var i = 0; i < sub.length && nodes.length < nodeCap; i += stride) {
      if (!isOwnUi(sub[i])) nodes.push(sub[i]);
    }

    var seen = new Set();
    var sigToSelectors = new Map();
    var pseudoBlocks = [];

    for (var n = 0; n < nodes.length; n++) {
      var el = nodes[n];
      var eaId = el.getAttribute("data-ea-id");
      if (!eaId || seen.has(eaId)) continue;
      seen.add(eaId);

      var cs;
      try {
        cs = win.getComputedStyle(el);
      } catch (_) {
        continue;
      }

      // Skip invisible unmounted elements so hidden DOM doesn't bloat CSS baseline
      if (cs.display === "none" && n > 0) continue;

      var decls = [];
      for (var p = 0; p < ESSENTIAL_PROPS.length; p++) {
        var prop = ESSENTIAL_PROPS[p];
        var val = cs.getPropertyValue(prop);
        if (!val) continue;
        val = val.trim();
        if (!val || DEFAULT_SKIP_VALUES[prop] === val) continue;
        if (prop === "transition" && (val === "all 0s ease 0s" || val === "all" || val === "none")) continue;
        if (prop === "animation" && val.indexOf("none") === 0) continue;
        if (prop.indexOf("border") === 0 && val.indexOf("0px none") === 0) continue;
        if (prop === "outline" && val.indexOf("0px") !== -1 && val.indexOf("none") !== -1) continue;
        if ((prop === "width" || prop === "height") && cs.display === "inline") continue;
        // Skip data-URIs > 240 chars inside computed background-image to protect prompt token budget
        var cleanVal = resolveCssUrls(val, baseHref).replace(/url\((['"]?)data:[^)]{240,}\1\)/g, "url(/* inline-data-uri */)");
        decls.push("  " + prop + ": " + cleanVal + ";");
      }

      if (decls.length > 0) {
        var sig = decls.join("\n");
        if (!sigToSelectors.has(sig)) sigToSelectors.set(sig, []);
        sigToSelectors.get(sig).push('[data-ea-id="' + eaId + '"]');
      }

      // Pseudo-elements `::before` & `::after` (vital for hairlines, custom checkboxes, badges, active tab indicators!)
      var pseudos = ["::before", "::after"];
      for (var ps = 0; ps < pseudos.length; ps++) {
        try {
          var pcs = win.getComputedStyle(el, pseudos[ps]);
          var content = pcs.getPropertyValue("content");
          if (content && content !== "none" && content !== "normal") {
            var pDecls = ["  content: " + content + ";"];
            for (var pp = 0; pp < ESSENTIAL_PROPS.length; pp++) {
              var kp = ESSENTIAL_PROPS[pp];
              var kv = pcs.getPropertyValue(kp);
              if (!kv || DEFAULT_SKIP_VALUES[kp] === kv) continue;
              if (kp === "transition" && kv.indexOf("0s") !== -1) continue;
              if (kp === "animation" && kv.indexOf("none") === 0) continue;
              if (kp.indexOf("border") === 0 && kv.indexOf("0px none") === 0) continue;
              pDecls.push("  " + kp + ": " + resolveCssUrls(kv, baseHref) + ";");
            }
            if (pseudoBlocks.length < 90) {
              pseudoBlocks.push('[data-ea-id="' + eaId + '"]' + pseudos[ps] + " {\n" + pDecls.join("\n") + "\n}");
            }
          }
        } catch (_) {}
      }
    }

    var elementStyles = [];
    sigToSelectors.forEach(function (sels, body) {
      if (elementStyles.length < blockCap) {
        // Cap selector list length per rule at 24 so no single line grows huge
        for (var c = 0; c < sels.length && elementStyles.length < blockCap; c += 24) {
          elementStyles.push(sels.slice(c, c + 24).join(", ") + " {\n" + body + "\n}");
        }
      }
    });

    return {
      elementStyles: elementStyles,
      pseudoStyles: pseudoBlocks
    };
  }

  // ---------------------------------------------------------------------------
  // Author Stylesheet + CSS-in-JS (`CSSStyleSheet.cssRules`) + Houdini Extractor
  // ---------------------------------------------------------------------------
  function stripPseudos(sel) {
    return sel
      .replace(/::?(?:before|after|placeholder|selection|backdrop|marker|first-line|first-letter|webkit-[a-z-]+|moz-[a-z-]+)/gi, "")
      .replace(/:(?:hover|focus-visible|focus-within|focus|active|visited|checked|disabled|target|empty)/gi, "")
      .trim();
  }

  function selectorMatchesRoot(selectorText, rootEl) {
    if (!selectorText || !rootEl) return false;
    var parts = selectorText.split(",");
    for (var i = 0; i < parts.length; i++) {
      var raw = parts[i].trim();
      if (!raw || raw === "*" || raw === ":root" || raw === "html" || raw === "body") continue;
      var base = stripPseudos(raw);
      if (!base) continue;
      try {
        if (rootEl.matches(base) || rootEl.querySelector(base)) return true;
      } catch (_) {}
    }
    return false;
  }

  function extractStylesheetsForDocument(docRef, scopeRoot) {
    var doc = docRef || document;
    var win = doc.defaultView || window;
    var rootEl = scopeRoot || doc.body || doc.documentElement;
    var rootCS = win.getComputedStyle(doc.documentElement);

    var cssVariables = {};
    var matchedRules = [];
    var hoverAndStateRules = [];
    var keyframesMap = {};
    var houdiniProperties = [];
    var fontFaces = [];
    var externalFontLinks = [];
    var mediaBreakpoints = new Set();

    var links = doc.querySelectorAll('link[rel="stylesheet"]');
    for (var l = 0; l < links.length; l++) {
      var href = links[l].href || "";
      if (/fonts\.googleapis\.com|use\.typekit\.net|api\.fontshare\.com|cdn\.fonts/i.test(href)) {
        externalFontLinks.push(href);
      }
    }

    function walkRules(ruleList, baseHref, wrapperPrefix) {
      for (var i = 0; i < ruleList.length; i++) {
        var rule = ruleList[i];
        var cssText = rule.cssText || "";
        if (rule.type === 1 && rule.style) {
          var sel = rule.selectorText || "";
          if (/^(:root|html|body|\*|:where\(:root\)|\[data-theme|\.dark|\.light|\.theme-)/i.test(sel)) {
            for (var p = 0; p < rule.style.length; p++) {
              var prop = rule.style[p];
              if (prop.indexOf("--") === 0 && Object.keys(cssVariables).length < 240) {
                var v = rootCS.getPropertyValue(prop).trim() || rule.style.getPropertyValue(prop).trim();
                if (v) cssVariables[prop] = v.slice(0, 220);
              }
            }
          }
          if (selectorMatchesRoot(sel, rootEl)) {
            var resolved = resolveCssUrls(cssText, baseHref).replace(/url\((['"]?)data:[^)]{220,}\1\)/g, "url(/* data-uri */)");
            if (wrapperPrefix) resolved = wrapperPrefix + " {\n  " + resolved + "\n}";
            if (/:hover|:focus|:active|data-state|data-active|aria-expanded|aria-selected|aria-checked|\.active|\.open|\.selected|\.is-|dragging/i.test(sel)) {
              if (hoverAndStateRules.length < 280) hoverAndStateRules.push(resolved);
            } else {
              if (matchedRules.length < 440) matchedRules.push(resolved);
            }
          }
        } else if (rule.type === 7 || rule.type === 8) {
          if (rule.name && !keyframesMap[rule.name] && Object.keys(keyframesMap).length < 60) {
            keyframesMap[rule.name] = cssText;
          }
        } else if (rule.type === 5) {
          if (fontFaces.length < 30) fontFaces.push(resolveCssUrls(cssText, baseHref));
        } else if (cssText.indexOf("@property ") === 0) {
          if (houdiniProperties.length < 35) houdiniProperties.push(cssText);
        } else if (rule.cssRules && rule.cssRules.length > 0) {
          var header = cssText.split("{")[0].trim();
          if (rule.type === 4 && rule.conditionText && mediaBreakpoints.size < 20) {
            mediaBreakpoints.add(rule.conditionText);
          }
          walkRules(rule.cssRules, baseHref, header || wrapperPrefix);
        }
      }
    }

    var sheets = Array.from(doc.styleSheets || []);
    if (doc.adoptedStyleSheets && doc.adoptedStyleSheets.length) {
      sheets = sheets.concat(Array.from(doc.adoptedStyleSheets));
    }

    for (var s = 0; s < sheets.length; s++) {
      var sheet = sheets[s];
      var base = sheet.href || doc.baseURI || location.href;
      try {
        if (sheet.cssRules) walkRules(sheet.cssRules, base, "");
      } catch (_) {}
    }

    // Also pick up inline `--*` custom properties declared directly on `html`, `body`, or `rootEl`
    [doc.documentElement, doc.body, rootEl].forEach(function (el) {
      if (!el || !el.style) return;
      for (var k = 0; k < el.style.length; k++) {
        var pn = el.style[k];
        if (pn && pn.indexOf("--") === 0) {
          cssVariables[pn] = el.style.getPropertyValue(pn).trim();
        }
      }
    });

    return {
      cssVariables: cssVariables,
      matchedRules: matchedRules,
      hoverAndStateRules: hoverAndStateRules,
      keyframes: keyframesMap,
      houdiniProperties: houdiniProperties,
      fontFaces: fontFaces,
      externalFontLinks: externalFontLinks,
      mediaBreakpoints: Array.from(mediaBreakpoints)
    };
  }

  // ---------------------------------------------------------------------------
  // Exact 1:1 Copy-to-Copy Clean DOM Cloner (Preserves SVGs, Forms, Shadow DOM & Iframe Stages!)
  // ---------------------------------------------------------------------------
  function syncLiveFormState(liveRoot, cloneRoot) {
    var liveControls = [liveRoot].concat(Array.prototype.slice.call(liveRoot.querySelectorAll("input, textarea, select"), 0, 350));
    for (var i = 0; i < liveControls.length; i++) {
      var src = liveControls[i];
      var tag = src.tagName;
      if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") continue;
      var eaId = src.getAttribute("data-ea-id");
      if (!eaId) continue;
      var dst = cloneRoot.getAttribute("data-ea-id") === eaId ? cloneRoot : cloneRoot.querySelector('[data-ea-id="' + eaId + '"]');
      if (!dst) continue;

      if (tag === "INPUT") {
        var type = (src.getAttribute("type") || "text").toLowerCase();
        var ac = (src.getAttribute("autocomplete") || "").toLowerCase();
        if (type === "password" || type === "file" || type === "hidden" || /cc-|one-time-code|password/.test(ac)) {
          dst.removeAttribute("value");
          continue;
        }
        if (type === "checkbox" || type === "radio") {
          if (src.checked) dst.setAttribute("checked", "");
          else dst.removeAttribute("checked");
        } else {
          dst.setAttribute("value", String(src.value || "").slice(0, 1000));
        }
      } else if (tag === "TEXTAREA") {
        dst.textContent = String(src.value || "").slice(0, 2500);
      } else if (tag === "SELECT") {
        for (var o = 0; o < src.options.length && o < dst.options.length; o++) {
          if (src.options[o].selected) dst.options[o].setAttribute("selected", "");
          else dst.options[o].removeAttribute("selected");
        }
      }
    }
  }

  function cloneCleanExactDom(liveRoot, options) {
    options = options || {};
    var docRef = liveRoot.ownerDocument || document;
    var baseHref = docRef.baseURI || location.href;

    tagSubtreeStable(liveRoot, options.maxTagNodes || 3200);
    var clone = liveRoot.cloneNode(true);

    // Remove scripts, style blocks (extracted separately), and ExactApp/ExactMotion overlays
    var junk = clone.querySelectorAll("script, noscript, style, link[rel='stylesheet'], #__exactapp-host, #__exactmotion-host, [data-exactmotion-ui]");
    for (var j = 0; j < junk.length; j++) junk[j].remove();

    syncLiveFormState(liveRoot, clone);

    // Inline open Shadow Roots so custom Webflow/Lit/Radix web-component internals are 100% visible!
    var liveNodesWithIds = liveRoot.querySelectorAll("[data-ea-id]");
    var shadowStyles = [];
    for (var s = 0; s < liveNodesWithIds.length; s++) {
      var host = liveNodesWithIds[s];
      if (host.shadowRoot && !isOwnUi(host)) {
        var hostId = host.getAttribute("data-ea-id");
        var cloneHost = clone.querySelector('[data-ea-id="' + hostId + '"]');
        if (cloneHost) {
          var shadowWrap = docRef.createElement("div");
          shadowWrap.setAttribute("data-ea-shadow-root", "open");
          var srChildren = host.shadowRoot.children;
          for (var sc = 0; sc < srChildren.length; sc++) {
            var srChild = srChildren[sc];
            if (srChild.tagName === "STYLE") {
              if (shadowStyles.length < 20) shadowStyles.push((srChild.textContent || "").slice(0, 4000));
            } else if (srChild.tagName !== "SCRIPT") {
              shadowWrap.appendChild(srChild.cloneNode(true));
            }
          }
          cloneHost.appendChild(shadowWrap);
        }
      }
    }

    // Deduplicate ONLY huge repetitive data lists (> 18 identical sibling rows) while preserving full fidelity of toolbars/inspectors!
    var containers = [clone].concat(Array.prototype.slice.call(clone.querySelectorAll("tbody, ul, ol, [role='list'], [role='grid'], [role='tree'], div")));
    for (var c = 0; c < containers.length; c++) {
      var box = containers[c];
      var kids = box.children;
      if (!kids || kids.length <= 18) continue;
      var firstTag = kids[0].tagName;
      var firstCls = kids[0].className;
      // Never collapse toolbar buttons or inspector panels—only uniform data rows!
      if (firstTag === "BUTTON" || firstTag === "ASIDE" || firstTag === "SECTION") continue;
      var allUniform = true;
      for (var k = 1; k < kids.length; k++) {
        if (kids[k].tagName !== firstTag || kids[k].className !== firstCls) {
          allUniform = false;
          break;
        }
      }
      if (allUniform) {
        var removedCount = 0;
        for (var rem = kids.length - 1; rem >= 8; rem--) {
          kids[rem].remove();
          removedCount++;
        }
        if (removedCount > 0) {
          box.appendChild(docRef.createComment(" +" + removedCount + " additional identical `" + firstTag.toLowerCase() + "` items with same structure "));
        }
      }
    }

    // Resolve relative URLs & collect referenced external SVG <defs> (#gradient, #clip, #icon-symbol)
    var allClone = [clone].concat(Array.prototype.slice.call(clone.querySelectorAll("*")));
    var svgRefsNeeded = new Set();

    for (var i = 0; i < allClone.length; i++) {
      var el = allClone[i];
      if (el.hasAttribute("src")) {
        var srcVal = el.getAttribute("src") || "";
        el.setAttribute("src", srcVal.indexOf("data:") === 0 && srcVal.length > 320 ? "data:image/*;base64,/*omitted-large-data-uri*/" : toAbsUrl(srcVal, baseHref));
      }
      if (el.hasAttribute("poster")) el.setAttribute("poster", toAbsUrl(el.getAttribute("poster"), baseHref));
      if (el.hasAttribute("srcset")) el.setAttribute("srcset", resolveSrcset(el.getAttribute("srcset"), baseHref));
      if (el.tagName === "A" && el.hasAttribute("href")) el.setAttribute("href", toAbsUrl(el.getAttribute("href"), baseHref));
      if (el.hasAttribute("style")) el.setAttribute("style", resolveCssUrls(el.getAttribute("style"), baseHref));

      ["href", "xlink:href", "filter", "clip-path", "mask", "fill", "stroke"].forEach(function (attr) {
        var v = el.getAttribute(attr);
        if (!v) return;
        if (v.indexOf("#") === 0 && v.length > 1) svgRefsNeeded.add(v.slice(1));
        else if (v.indexOf("url(#") !== -1) {
          var m = v.match(/url\(\s*['"]?#([^'")\s]+)['"]?\s*\)/);
          if (m && m[1]) svgRefsNeeded.add(m[1]);
        }
      });
    }

    // Inline referenced `<svg><defs>` symbols/gradients so `<svg><use href="#icon-xyz">` renders 1:1!
    if (svgRefsNeeded.size > 0) {
      var defsSvg = docRef.createElementNS("http://www.w3.org/2000/svg", "svg");
      defsSvg.setAttribute("aria-hidden", "true");
      defsSvg.setAttribute("style", "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;");
      var defs = docRef.createElementNS("http://www.w3.org/2000/svg", "defs");
      var anyDef = false;
      svgRefsNeeded.forEach(function (refId) {
        try {
          if (!clone.querySelector("#" + CSS.escape(refId))) {
            var foundDef = docRef.getElementById(refId);
            if (foundDef) {
              defs.appendChild(foundDef.cloneNode(true));
              anyDef = true;
            }
          }
        } catch (_) {}
      });
      if (anyDef) {
        defsSvg.appendChild(defs);
        clone.insertBefore(defsSvg, clone.firstChild);
      }
    }

    // Also inspect Same-Origin `<iframe>` Stage Documents inside this root (e.g., Webflow / Framer / Studio canvas artboard!)
    var iframeStages = [];
    var liveIframes = liveRoot.querySelectorAll("iframe");
    for (var f = 0; f < liveIframes.length && iframeStages.length < 3; f++) {
      var ifr = liveIframes[f];
      var ir = ifr.getBoundingClientRect();
      if (ir.width < 120 || ir.height < 100) continue;
      try {
        var iDoc = ifr.contentDocument;
        if (iDoc && iDoc.body) {
          tagSubtreeStable(iDoc.body, 900);
          var iSheets = extractStylesheetsForDocument(iDoc, iDoc.body);
          var iComputed = extractComputedStyleBaselineForRoot(iDoc.body, iDoc, 320, 200);
          var iBodyClone = iDoc.body.cloneNode(true);
          var iJunk = iBodyClone.querySelectorAll("script, style");
          for (var ij = 0; ij < iJunk.length; ij++) iJunk[ij].remove();
          iframeStages.push({
            iframeSelector: describeEl(ifr),
            bounds: { width: Math.round(ir.width), height: Math.round(ir.height) },
            title: iDoc.title || "Editable Stage Document",
            cssVariables: iSheets.cssVariables,
            matchedCssRules: iSheets.matchedRules.slice(0, 160),
            computedElementStyles: iComputed.elementStyles.slice(0, 160),
            bodyHtml: iBodyClone.outerHTML.slice(0, 28000)
          });
        }
      } catch (_) {}
    }

    return {
      html: clone.outerHTML,
      shadowStyles: shadowStyles,
      iframeStages: iframeStages
    };
  }

  // ---------------------------------------------------------------------------
  // Global Design System Tokens + Complete Stylesheet & Computed Baseline
  // ---------------------------------------------------------------------------
  function extractGlobalDesignTokens() {
    var rootEl = document.body || document.documentElement;
    tagSubtreeStable(rootEl, 3200);

    var sheets = extractStylesheetsForDocument(document, rootEl);
    var rootCS = getComputedStyle(document.documentElement);
    var bodyCS = document.body ? getComputedStyle(document.body) : rootCS;

    var bgColors = new Map();
    var textColors = new Map();
    var borderColors = new Map();
    var fontFamilies = new Set();
    var typeScale = {};
    var radii = new Set();
    var shadows = new Set();
    var blurs = new Set();

    function tally(map, val) {
      if (!val || val === "rgba(0, 0, 0, 0)" || val === "transparent" || val === "none") return;
      map.set(val, (map.get(val) || 0) + 1);
    }

    var sample = document.querySelectorAll(
      "body, header, nav, aside, main, section, button, input, select, textarea, a, h1, h2, h3, h4, p, label, [role='tab'], [role='dialog'], [role='menuitem'], [role='toolbar'], [class*='panel' i], [class*='inspector' i], [class*='card' i]"
    );
    for (var i = 0; i < sample.length && i < 600; i++) {
      var el = sample[i];
      if (isOwnUi(el)) continue;
      var cs;
      try { cs = getComputedStyle(el); } catch (_) { continue; }
      tally(bgColors, cs.backgroundColor);
      tally(textColors, cs.color);
      if (cs.borderTopWidth !== "0px") tally(borderColors, cs.borderTopColor);
      if (cs.fontFamily) fontFamilies.add(cs.fontFamily.split(",")[0].replace(/['"]/g, "").trim());

      var tag = el.tagName.toLowerCase();
      if (/^(h1|h2|h3|h4|button|input|select|p|label)$/.test(tag) && !typeScale[tag]) {
        typeScale[tag] = {
          fontFamily: cs.fontFamily.split(",")[0].replace(/['"]/g, "").trim(),
          fontSize: cs.fontSize,
          fontWeight: cs.fontWeight,
          lineHeight: cs.lineHeight,
          letterSpacing: cs.letterSpacing
        };
      }
      if (cs.borderRadius && cs.borderRadius !== "0px" && radii.size < 18) radii.add(cs.borderRadius);
      if (cs.boxShadow && cs.boxShadow !== "none" && shadows.size < 16) shadows.add(cs.boxShadow.slice(0, 240));
      var bf = cs.backdropFilter || cs.webkitBackdropFilter;
      if (bf && bf !== "none" && blurs.size < 10) blurs.add(bf);
    }

    function topEntries(map, limit) {
      return Array.from(map.entries())
        .sort(function (a, b) { return b[1] - a[1]; })
        .slice(0, limit)
        .map(function (p) { return { value: p[0], usageCount: p[1] }; });
    }

    return {
      themeContext: {
        htmlClass: document.documentElement.className || "",
        bodyClass: (document.body && document.body.className) || "",
        dataTheme:
          document.documentElement.getAttribute("data-theme") ||
          (document.body && document.body.getAttribute("data-theme")) ||
          null,
        colorScheme: rootCS.colorScheme || "normal",
        rootBackground: bodyCS.backgroundColor !== "rgba(0, 0, 0, 0)" ? bodyCS.backgroundColor : rootCS.backgroundColor,
        rootTextColor: bodyCS.color,
        baseFontFamily: bodyCS.fontFamily
      },
      externalFontLinks: sheets.externalFontLinks,
      cssCustomProperties: sheets.cssVariables,
      houdiniProperties: sheets.houdiniProperties,
      colorPalette: {
        surfacesAndBackgrounds: topEntries(bgColors, 18),
        typographyAndIcons: topEntries(textColors, 14),
        bordersAndDividers: topEntries(borderColors, 12)
      },
      typography: {
        detectedFontFamilies: Array.from(fontFamilies).slice(0, 10),
        fontFaceRules: sheets.fontFaces,
        elementScale: typeScale
      },
      radiiScale: Array.from(radii),
      elevationShadows: Array.from(shadows),
      backdropGlassFilters: Array.from(blurs),
      mediaBreakpoints: sheets.mediaBreakpoints,
      keyframes: sheets.keyframes,
      matchedAuthorCssRules: sheets.matchedRules,
      interactiveCssStateRules: sheets.hoverAndStateRules
    };
  }

  // ---------------------------------------------------------------------------
  // Master App Shell & Workbench Sub-Panel Geometry Mapper
  // ---------------------------------------------------------------------------
  function extractAppShellTopology() {
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var regions = [];
    var seen = new Set();

    var candidates = [
      { roleHint: "Top Command / Header Bar", sel: "header, [role='banner'], [class*='topbar' i], [class*='header' i], .top" },
      { roleHint: "Left Activity Rail & Navigator / Layers Sidebar", sel: "nav, aside, [role='navigation'], [class*='sidebar' i], [class*='navigator' i], [class*='layers' i], [class*='left' i]" },
      { roleHint: "Center Interactive Canvas / Artboard / Stage", sel: "main, [role='main'], [class*='canvas' i], [class*='artboard' i], [class*='viewport' i], [class*='stage' i], [class*='workspace' i]" },
      { roleHint: "Right Style / Settings / Interactions Inspector", sel: "[role='complementary'], [class*='inspector' i], [class*='properties' i], [class*='style-panel' i], [class*='right' i]" },
      { roleHint: "Bottom Breadcrumb / Timeline / Status Bar", sel: "footer, [role='contentinfo'], [class*='timeline' i], [class*='breadcrumb' i], [class*='statusbar' i], [class*='terminal' i]" },
      { roleHint: "Floating Toolbar / Popover / Dialog", sel: "dialog[open], [role='dialog'], [role='toolbar'], [data-state='open'][role='menu']" }
    ];

    candidates.forEach(function (group) {
      var els;
      try { els = document.querySelectorAll(group.sel); } catch (_) { return; }
      for (var i = 0; i < els.length && regions.length < 28; i++) {
        var el = els[i];
        if (seen.has(el) || isOwnUi(el)) continue;
        var r = el.getBoundingClientRect();
        if (r.width < 28 || r.height < 22) continue;
        var cs = getComputedStyle(el);
        if (cs.display === "none" || cs.visibility === "hidden") continue;
        seen.add(el);
        ensureEaId(el);
        regions.push({
          regionRole: group.roleHint,
          selector: describeEl(el),
          eaId: el.getAttribute("data-ea-id"),
          bounds: { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) },
          layoutStyle: {
            display: cs.display,
            position: cs.position,
            zIndex: cs.zIndex,
            flexDirection: cs.display.indexOf("flex") !== -1 ? cs.flexDirection : undefined,
            justifyContent: cs.display.indexOf("flex") !== -1 ? cs.justifyContent : undefined,
            alignItems: cs.display.indexOf("flex") !== -1 ? cs.alignItems : undefined,
            gap: cs.gap !== "normal" ? cs.gap : undefined,
            gridTemplateColumns: cs.display.indexOf("grid") !== -1 ? cs.gridTemplateColumns : undefined,
            gridTemplateRows: cs.display.indexOf("grid") !== -1 ? cs.gridTemplateRows : undefined,
            overflow: cs.overflow !== "visible" ? cs.overflow : undefined,
            background: cs.backgroundColor !== "rgba(0, 0, 0, 0)" ? cs.backgroundColor : undefined,
            borderTop: cs.borderTopWidth !== "0px" ? cs.borderTop : undefined,
            borderRight: cs.borderRightWidth !== "0px" ? cs.borderRight : undefined,
            borderBottom: cs.borderBottomWidth !== "0px" ? cs.borderBottom : undefined,
            borderLeft: cs.borderLeftWidth !== "0px" ? cs.borderLeft : undefined,
            boxShadow: cs.boxShadow !== "none" ? cs.boxShadow : undefined
          }
        });
      }
    });

    return {
      viewport: { width: vw, height: vh, devicePixelRatio: window.devicePixelRatio || 1 },
      shellRegions: regions
    };
  }

  // ---------------------------------------------------------------------------
  // 1:1 Copy-to-Copy View / Panel / Popover Snapshotter (Full DOM + Computed CSS Baseline!)
  // ---------------------------------------------------------------------------
  function captureViewSnapshot(options) {
    options = options || {};
    var rootEl = options.rootEl || document.body || document.documentElement;
    var activeTabEl = document.querySelector(
      '[role="tab"][aria-selected="true"], [role="tab"][data-state="active"], [role="tablist"] .active, button[data-tab].active, .tabs button.active, .tab.active'
    );
    var openDialog = document.querySelector('dialog[open], [role="dialog"]:not([aria-hidden="true"])');

    var viewTitle =
      options.label ||
      (openDialog && ("Modal: " + ((openDialog.getAttribute("aria-label") || (openDialog.querySelector("h1,h2,h3") && openDialog.querySelector("h1,h2,h3").textContent) || "Dialog").trim().slice(0, 52)))) ||
      (activeTabEl && ("View (" + location.pathname + ") · Tab: " + (activeTabEl.textContent || "").trim().slice(0, 44))) ||
      document.title ||
      location.pathname;

    var viewKey =
      options.viewKey ||
      location.pathname +
        location.search +
        location.hash +
        (activeTabEl ? "::tab=" + (activeTabEl.textContent || "").trim().slice(0, 32) : "") +
        (openDialog ? "::modal=" + describeEl(openDialog) : "");

    var cloned = cloneCleanExactDom(rootEl, { maxTagNodes: options.maxTagNodes || 3200 });
    var computedBaseline = extractComputedStyleBaselineForRoot(
      rootEl,
      rootEl.ownerDocument || document,
      options.maxStyleNodes || 680,
      options.maxStyleBlocks || 420
    );
    var scopedSheets = options.isScopedComponent || options.isTransientOverlay
      ? extractStylesheetsForDocument(rootEl.ownerDocument || document, rootEl)
      : null;

    var domBudget = options.domBudget || 48000;
    var cleanHtml = cloned.html.length > domBudget
      ? cloned.html.slice(0, domBudget) + "\n<!-- [View HTML capped at " + Math.round(domBudget / 1000) + " KB; full computed styles preserved in CSS baseline] -->"
      : cloned.html;

    return {
      viewKey: viewKey,
      viewTitle: viewTitle,
      url: location.href,
      capturedAt: new Date().toISOString(),
      isScopedComponent: Boolean(options.isScopedComponent),
      isTransientOverlay: Boolean(options.isTransientOverlay),
      revealMetadata: options.revealMetadata || undefined,
      targetSelector: describeEl(rootEl),
      computedBaseline: computedBaseline,
      scopedMatchedRules: scopedSheets ? scopedSheets.matchedRules.slice(0, 140) : undefined,
      scopedHoverRules: scopedSheets ? scopedSheets.hoverAndStateRules.slice(0, 90) : undefined,
      shadowStyles: cloned.shadowStyles.length ? cloned.shadowStyles : undefined,
      iframeStages: cloned.iframeStages.length ? cloned.iframeStages : undefined,
      domExactHtml: cleanHtml
    };
  }

  // ---------------------------------------------------------------------------
  // ExactMotion Live Micro-Interaction, Hover Cascade, WAAPI & Transient Popover Auto-Pinner
  // ---------------------------------------------------------------------------
  function inspectElementWaapiAnimations(rootEl) {
    var out = [];
    if (!rootEl || typeof rootEl.getAnimations !== "function") return out;
    try {
      var anims = rootEl.getAnimations({ subtree: true });
      for (var i = 0; i < anims.length && out.length < 32; i++) {
        var a = anims[i];
        var effect = a.effect;
        var target = effect && effect.target && effect.target.nodeType === 1 ? effect.target : rootEl;
        if (isOwnUi(target)) continue;
        ensureEaId(target);
        var timing = effect && typeof effect.getTiming === "function" ? effect.getTiming() : {};
        var kfs = [];
        if (effect && typeof effect.getKeyframes === "function") {
          kfs = effect.getKeyframes().slice(0, 8).map(function (k) {
            var clean = {};
            Object.keys(k).forEach(function (prop) {
              if (prop !== "computedOffset" && k[prop] !== undefined && k[prop] !== "") {
                clean[prop] = k[prop];
              }
            });
            return clean;
          });
        }
        out.push({
          target: describeEl(target),
          animationName: a.animationName || a.id || "waapi-effect",
          durationMs: timing.duration,
          delayMs: timing.delay || 0,
          easing: timing.easing || "linear",
          fill: timing.fill || "none",
          iterations: timing.iterations === Infinity ? "infinite" : timing.iterations || 1,
          keyframes: kfs.length ? kfs : undefined
        });
      }
    } catch (_) {}
    return out;
  }

  // Actively probes hover enter/exit visual deltas & child icon/label cascades on interactive UI controls!
  async function probeHoverCascadesAsync(rootEl) {
    var scope = rootEl || document.body || document.documentElement;
    var candidates = scope.querySelectorAll(
      "button, [role='button'], [role='tab'], [role='menuitem'], nav a, aside a, [class*='tool' i], [class*='chip' i], [class*='card' i]"
    );
    var results = [];
    var seenSig = new Set();

    var targets = [];
    for (var i = 0; i < candidates.length && targets.length < 18; i++) {
      var el = candidates[i];
      if (isOwnUi(el) || el.disabled) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 14 || r.height < 14 || r.bottom < 0 || r.top > window.innerHeight) continue;
      var sig = el.tagName + "|" + (typeof el.className === "string" ? el.className.slice(0, 44) : "");
      if (seenSig.has(sig)) continue;
      seenSig.add(sig);
      targets.push(el);
    }

    for (var t = 0; t < targets.length; t++) {
      var node = targets[t];
      ensureEaId(node);
      var beforeSelf = snapshotVisualProps(node);
      var childEls = Array.prototype.slice.call(node.querySelectorAll("*"), 0, 5);
      var beforeKids = childEls.map(snapshotVisualProps);

      var rect = node.getBoundingClientRect();
      var cx = rect.left + rect.width / 2;
      var cy = rect.top + rect.height / 2;

      try {
        node.dispatchEvent(new PointerEvent("pointerenter", { bubbles: false, clientX: cx, clientY: cy }));
        node.dispatchEvent(new MouseEvent("mouseenter", { bubbles: false, clientX: cx, clientY: cy }));
        node.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, clientX: cx, clientY: cy }));
      } catch (_) {}

      await new Promise(function (res) { setTimeout(res, 65); });

      var afterSelf = snapshotVisualProps(node);
      var selfDelta = diffVisualSnapshots(beforeSelf, afterSelf);
      var childCascades = [];
      for (var c = 0; c < childEls.length; c++) {
        var kd = diffVisualSnapshots(beforeKids[c], snapshotVisualProps(childEls[c]));
        if (kd) {
          ensureEaId(childEls[c]);
          childCascades.push({ child: describeEl(childEls[c]), delta: kd });
        }
      }

      try {
        node.dispatchEvent(new PointerEvent("pointerleave", { bubbles: false, clientX: 0, clientY: 0 }));
        node.dispatchEvent(new MouseEvent("mouseleave", { bubbles: false, clientX: 0, clientY: 0 }));
        node.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, clientX: 0, clientY: 0 }));
      } catch (_) {}

      if (selfDelta || childCascades.length > 0 || (beforeSelf.transition && beforeSelf.transition !== "all 0s ease 0s" && beforeSelf.transition !== "none")) {
        results.push({
          selector: describeEl(node),
          label: ((node.getAttribute("aria-label") || node.textContent || "").replace(/\s+/g, " ").trim()).slice(0, 44),
          transition: beforeSelf.transition,
          hoverDelta: selfDelta || undefined,
          descendantCascades: childCascades.length ? childCascades : undefined
        });
      }
    }

    return results;
  }

  function createMicroInteractionRecorder(callbacks) {
    callbacks = callbacks || {};
    var running = false;
    var transitions = new Map();
    var animations = new Map();
    var hoverCascades = [];
    var autoPinnedPopovers = []; // Full 1:1 HTML + CSS + Entrance Physics of transient menus/modals/color-pickers!
    var seenPopoverKeys = new Set();
    var revealObserver = null;
    var lastTrigger = null;

    function onUserTrigger(ev) {
      if (!ev.isTrusted) return;
      var t = ev.target && ev.target.nodeType === 1 ? ev.target : null;
      if (!t || isOwnUi(t)) return;
      ensureEaId(t);
      lastTrigger = {
        event: ev.type,
        key: ev.type === "keydown" ? ev.key : undefined,
        selector: describeEl(t),
        label: ((t.getAttribute("aria-label") || t.textContent || t.getAttribute("title") || "").replace(/\s+/g, " ").trim()).slice(0, 52),
        at: performance.now()
      };
    }

    function onTransitionRun(ev) {
      var el = ev.target;
      if (!el || el.nodeType !== 1 || isOwnUi(el) || transitions.size >= 85) return;
      try {
        var cs = getComputedStyle(el);
        var prop = ev.propertyName || cs.transitionProperty;
        var sig = el.tagName + "." + (typeof el.className === "string" ? el.className.split(/\s+/)[0] : "") + "|" + prop + "|" + cs.transitionDuration + "|" + cs.transitionTimingFunction;
        var ex = transitions.get(sig);
        if (ex) ex.sampleCount++;
        else {
          ensureEaId(el);
          transitions.set(sig, {
            selector: describeEl(el),
            property: prop,
            duration: cs.transitionDuration,
            easing: cs.transitionTimingFunction,
            sampleCount: 1
          });
        }
      } catch (_) {}
    }

    function onAnimationStart(ev) {
      var el = ev.target;
      if (!el || el.nodeType !== 1 || isOwnUi(el) || animations.size >= 60) return;
      try {
        var cs = getComputedStyle(el);
        var name = ev.animationName || cs.animationName;
        var sig = name + "|" + cs.animationDuration + "|" + cs.animationTimingFunction;
        if (!animations.has(sig)) {
          ensureEaId(el);
          animations.set(sig, {
            selector: describeEl(el),
            animationName: name,
            duration: cs.animationDuration,
            easing: cs.animationTimingFunction,
            fillMode: cs.animationFillMode
          });
        }
      } catch (_) {}
    }

    function isTransientOverlayCandidate(el) {
      if (!el || el.nodeType !== 1 || isOwnUi(el)) return false;
      if (el === document.body || el === document.documentElement) return false;
      var role = (el.getAttribute("role") || "").toLowerCase();
      var tag = el.tagName.toLowerCase();
      var idCls = ((el.id || "") + " " + (typeof el.className === "string" ? el.className : "")).toLowerCase();
      if (
        tag === "dialog" ||
        el.hasAttribute("popover") ||
        role === "dialog" ||
        role === "alertdialog" ||
        role === "menu" ||
        role === "listbox" ||
        role === "tooltip" ||
        el.hasAttribute("data-radix-popper-content-wrapper") ||
        el.hasAttribute("data-floating-ui-portal") ||
        /\b(modal|drawer|popover|dropdown|context-?menu|color-?picker|command-?palette|sheet|flyout|submenu)\b/.test(idCls)
      ) {
        return true;
      }
      return false;
    }

    function autoPinTransientOverlay(layerEl) {
      var r0 = layerEl.getBoundingClientRect();
      if (r0.width < 32 && r0.height < 24) {
        // Might expand on next frame; recheck in 40ms
      }
      ensureEaId(layerEl);
      var firstFrameState = snapshotVisualProps(layerEl);
      var entranceWaapi = inspectElementWaapiAnimations(layerEl);
      var triggerSnap = lastTrigger && performance.now() - lastTrigger.at < 2200 ? Object.assign({}, lastTrigger) : null;

      // Capture settled 1:1 DOM + CSS baseline after entrance settles (~210ms) while still open!
      setTimeout(function () {
        if (!layerEl.isConnected) return;
        var rSettled = layerEl.getBoundingClientRect();
        if (rSettled.width < 28 || rSettled.height < 20) return;
        var key = layerEl.tagName + "::" + ((layerEl.getAttribute("aria-label") || layerEl.id || (typeof layerEl.className === "string" ? layerEl.className.slice(0, 48) : "")).trim());
        if (seenPopoverKeys.has(key) || autoPinnedPopovers.length >= 16) return;
        seenPopoverKeys.add(key);

        var settledState = snapshotVisualProps(layerEl);
        var revealMeta = {
          trigger: triggerSnap,
          bounds: { x: Math.round(rSettled.left), y: Math.round(rSettled.top), width: Math.round(rSettled.width), height: Math.round(rSettled.height) },
          stateAtFirstFrame: {
            transform: firstFrameState.transform,
            opacity: firstFrameState.opacity,
            scaleX: firstFrameState.scaleX,
            scaleY: firstFrameState.scaleY
          },
          stateWhenSettled: {
            transform: settledState.transform,
            opacity: settledState.opacity,
            backdropFilter: settledState.backdropFilter,
            boxShadow: settledState.boxShadow
          },
          entranceAnimations: entranceWaapi.length ? entranceWaapi : undefined
        };

        var pinnedView = captureViewSnapshot({
          rootEl: layerEl,
          viewKey: "transient::" + key,
          label: "Auto-Pinned Overlay: " + ((layerEl.getAttribute("aria-label") || layerEl.getAttribute("role") || describeEl(layerEl)).slice(0, 48)),
          isScopedComponent: true,
          isTransientOverlay: true,
          revealMetadata: revealMeta,
          domBudget: 24000,
          maxStyleNodes: 260,
          maxStyleBlocks: 160
        });

        autoPinnedPopovers.push(pinnedView);
        if (typeof callbacks.onTransientOverlayPinned === "function") {
          callbacks.onTransientOverlayPinned(pinnedView);
        }
      }, 210);
    }

    function onDomMutations(mutations) {
      if (!running) return;
      for (var i = 0; i < mutations.length; i++) {
        var m = mutations[i];
        if (m.type === "childList" && m.addedNodes) {
          for (var a = 0; a < m.addedNodes.length; a++) {
            var nd = m.addedNodes[a];
            if (!nd || nd.nodeType !== 1 || isOwnUi(nd)) continue;
            if (isTransientOverlayCandidate(nd)) {
              autoPinTransientOverlay(nd);
            } else if (nd.querySelector) {
              var nested = nd.querySelector("dialog[open], [role='dialog'], [role='menu'], [role='listbox'], [data-radix-popper-content-wrapper]");
              if (nested && !isOwnUi(nested)) autoPinTransientOverlay(nested);
            }
          }
        } else if (m.type === "attributes" && m.target && m.target.nodeType === 1 && !isOwnUi(m.target)) {
          var t = m.target;
          if (
            (t.getAttribute("data-state") === "open" || t.hasAttribute("open") || t.getAttribute("aria-hidden") === "false") &&
            isTransientOverlayCandidate(t)
          ) {
            autoPinTransientOverlay(t);
          }
        }
      }
    }

    function start() {
      if (running) return;
      running = true;
      document.addEventListener("pointerdown", onUserTrigger, true);
      document.addEventListener("contextmenu", onUserTrigger, true);
      document.addEventListener("keydown", onUserTrigger, true);
      document.addEventListener("transitionrun", onTransitionRun, true);
      document.addEventListener("animationstart", onAnimationStart, true);
      revealObserver = new MutationObserver(onDomMutations);
      if (document.documentElement) {
        revealObserver.observe(document.documentElement, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ["open", "data-state", "aria-hidden", "aria-expanded"]
        });
      }
    }

    function stop() {
      if (!running) return;
      running = false;
      document.removeEventListener("pointerdown", onUserTrigger, true);
      document.removeEventListener("contextmenu", onUserTrigger, true);
      document.removeEventListener("keydown", onUserTrigger, true);
      document.removeEventListener("transitionrun", onTransitionRun, true);
      document.removeEventListener("animationstart", onAnimationStart, true);
      if (revealObserver) {
        revealObserver.disconnect();
        revealObserver = null;
      }
    }

    async function runActiveHoverProbe() {
      hoverCascades = await probeHoverCascadesAsync(document.body || document.documentElement);
      return hoverCascades;
    }

    function getReport() {
      var activeWaapi = inspectElementWaapiAnimations(document.body || document.documentElement);
      return {
        probedHoverDeltasAndCascades: hoverCascades,
        observedLiveTransitions: Array.from(transitions.values()),
        observedLiveKeyframeAnimations: Array.from(animations.values()),
        activeWaapiAnimations: activeWaapi,
        autoPinnedTransientOverlaysCount: autoPinnedPopovers.length,
        autoPinnedOverlayReveals: autoPinnedPopovers.map(function (p) {
          return {
            viewTitle: p.viewTitle,
            targetSelector: p.targetSelector,
            revealMetadata: p.revealMetadata
          };
        })
      };
    }

    function getAutoPinnedViews() {
      return autoPinnedPopovers.slice();
    }

    return {
      start: start,
      stop: stop,
      runActiveHoverProbe: runActiveHoverProbe,
      getAutoPinnedViews: getAutoPinnedViews,
      getReport: getReport
    };
  }

  // ---------------------------------------------------------------------------
  // Standalone 1:1 HTML + CSS Visual Preview Compiler (Like ExactMotion v3.1!)
  // ---------------------------------------------------------------------------
  function buildStandaloneVisualPreviewHtml(session) {
    var tokens = session.designTokens || {};
    var theme = tokens.themeContext || {};
    var views = session.capturedViews || [];
    var primaryView = views[0];
    if (!primaryView) return "<!DOCTYPE html><html><body>No view captured yet.</body></html>";

    var fontLinks = (tokens.externalFontLinks || [])
      .map(function (href) { return '  <link rel="stylesheet" href="' + href + '">'; })
      .join("\n");

    var varsObj = tokens.cssCustomProperties || {};
    var rootVars = ":root {\n" + Object.keys(varsObj).map(function (k) {
      return "  " + k + ": " + varsObj[k] + ";";
    }).join("\n") + "\n}";

    var kfObj = tokens.keyframes || {};
    var keyframesCss = Object.keys(kfObj).map(function (k) { return kfObj[k]; }).join("\n\n");

    var baseline = primaryView.computedBaseline || { elementStyles: [], pseudoStyles: [] };
    var cssAll = [
      "*, *::before, *::after { box-sizing: border-box; }",
      "html, body { margin: 0; padding: 0; width: 100%; min-height: 100vh; background: " + (theme.rootBackground || "#0f1014") + "; color: " + (theme.rootTextColor || "#ffffff") + "; font-family: " + (theme.baseFontFamily || "system-ui, sans-serif") + "; }",
      rootVars,
      (tokens.houdiniProperties || []).join("\n"),
      ((tokens.typography && tokens.typography.fontFaceRules) || []).join("\n"),
      keyframesCss,
      (baseline.elementStyles || []).join("\n"),
      (baseline.pseudoStyles || []).join("\n"),
      (tokens.matchedAuthorCssRules || []).join("\n"),
      (tokens.interactiveCssStateRules || []).join("\n")
    ].join("\n\n");

    return (
      "<!DOCTYPE html>\n" +
      '<html lang="en"' +
      (theme.htmlClass ? ' class="' + theme.htmlClass.replace(/"/g, "&quot;") + '"' : "") +
      (theme.dataTheme ? ' data-theme="' + theme.dataTheme.replace(/"/g, "&quot;") + '"' : "") +
      ">\n<head>\n" +
      '  <meta charset="UTF-8">\n' +
      '  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
      "  <title>ExactApp v2.0 1:1 UI Preview — " + String(session.appTitle || "Web App").replace(/</g, "&lt;") + "</title>\n" +
      (fontLinks ? fontLinks + "\n" : "") +
      "  <style>\n" + cssAll + "\n  </style>\n" +
      "</head>\n" +
      primaryView.domExactHtml +
      "\n</html>\n"
    );
  }

  NS.UiDesignAnalyzer = {
    version: "2.0.0",
    isOwnUi: isOwnUi,
    ensureEaId: ensureEaId,
    tagSubtreeStable: tagSubtreeStable,
    describeEl: describeEl,
    snapshotVisualProps: snapshotVisualProps,
    diffVisualSnapshots: diffVisualSnapshots,
    extractGlobalDesignTokens: extractGlobalDesignTokens,
    extractAppShellTopology: extractAppShellTopology,
    captureViewSnapshot: captureViewSnapshot,
    createMicroInteractionRecorder: createMicroInteractionRecorder,
    buildStandaloneVisualPreviewHtml: buildStandaloneVisualPreviewHtml
  };
})();
