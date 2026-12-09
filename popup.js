// ExactApp Cloner v1.0 — Toolbar Popup Controller

(function () {
  var statusPill = document.getElementById("status-pill");
  var errorBox = document.getElementById("error-box");
  var idleCard = document.getElementById("idle-card");
  var analyzingCard = document.getElementById("analyzing-card");
  var resultsCard = document.getElementById("results-card");

  var stackNext = document.getElementById("stack-nextjs");
  var stackVite = document.getElementById("stack-vite");
  var stackHtml = document.getElementById("stack-html");
  var cdpToggle = document.getElementById("cdp-toggle");
  var cdpSub = document.getElementById("cdp-sub");
  var customInput = document.getElementById("custom-prompt");
  var presetChips = document.querySelectorAll(".preset-chip");

  var btnAnalyze = document.getElementById("btn-analyze");
  var btnPickOnly = document.getElementById("btn-pick-only");
  var btnOpenStudioIdle = document.getElementById("btn-open-studio-idle");

  var btnCompileNow = document.getElementById("btn-compile-now");
  var btnAutoProbe = document.getElementById("btn-auto-probe");
  var btnPinModal = document.getElementById("btn-pin-modal");
  var btnStop = document.getElementById("btn-stop");

  var btnOpenStudio = document.getElementById("btn-open-studio");
  var btnCopyP1 = document.getElementById("btn-copy-p1");
  var btnDlP1 = document.getElementById("btn-dl-p1");
  var btnDlHtml = document.getElementById("btn-dl-html");
  var btnCopyP2 = document.getElementById("btn-copy-p2");
  var btnDlP2 = document.getElementById("btn-dl-p2");

  var targetStack = "nextjs-fullstack";
  var enableCdp = true;
  var storedSession = null;

  var isExt = typeof chrome !== "undefined" && chrome && chrome.runtime && Boolean(chrome.runtime.id);

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.hidden = false;
  }

  function clearError() {
    errorBox.hidden = true;
    errorBox.textContent = "";
  }

  function sendPopupAction(payload, cb) {
    if (!isExt) {
      if (cb) cb({ ok: false, error: "Load unpacked extension in chrome://extensions to analyze live web apps." });
      return;
    }
    chrome.runtime.sendMessage({ type: "POPUP_ACTION", payload: payload }, function (resp) {
      if (chrome.runtime.lastError) {
        if (cb) cb({ ok: false, error: chrome.runtime.lastError.message });
        return;
      }
      if (cb) cb(resp || { ok: false });
    });
  }

  function openStudioTab() {
    if (!isExt) return;
    chrome.runtime.sendMessage({ type: "OPEN_STUDIO" }, function () {
      window.close();
    });
  }

  function setStackUI(st) {
    targetStack = st || "nextjs-fullstack";
    stackNext.className = targetStack === "nextjs-fullstack" ? "seg-btn active" : "seg-btn";
    stackVite.className = targetStack === "react-vite" ? "seg-btn active" : "seg-btn";
    stackHtml.className = targetStack === "standalone-html" ? "seg-btn active" : "seg-btn";
  }

  function setCdpUI(on) {
    enableCdp = on !== false;
    cdpToggle.checked = enableCdp;
    cdpSub.textContent = enableCdp
      ? "On · Network bodies, WebSockets, V8 chunks & IndexedDB"
      : "Off · MAIN-world Fetch/WS & Acorn AST only (no debug bar)";
  }

  function persistPrefs() {
    var prefs = {
      targetStack: targetStack,
      enableCdp: enableCdp,
      customInstructions: customInput.value || ""
    };
    if (isExt && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ exactAppPrefs: prefs });
    }
    sendPopupAction(
      {
        type: "SET_PREFS",
        targetStack: prefs.targetStack,
        enableCdp: prefs.enableCdp,
        customInstructions: prefs.customInstructions
      },
      function () {}
    );
  }

  stackNext.onclick = function () { setStackUI("nextjs-fullstack"); persistPrefs(); };
  stackVite.onclick = function () { setStackUI("react-vite"); persistPrefs(); };
  stackHtml.onclick = function () { setStackUI("standalone-html"); persistPrefs(); };
  cdpToggle.onchange = function () { setCdpUI(cdpToggle.checked); persistPrefs(); };
  customInput.oninput = function () { persistPrefs(); };

  Array.prototype.forEach.call(presetChips, function (chip) {
    chip.onclick = function () {
      customInput.value = chip.getAttribute("data-preset") || "";
      persistPrefs();
    };
  });

  function setModeUI(status) {
    var mode = (status && status.mode) || "IDLE";
    if (mode === "ANALYZING" || mode === "PICKING") {
      statusPill.textContent = mode === "PICKING" ? "Picking" : "Analyzing";
      statusPill.className = "pill live";
      idleCard.hidden = true;
      analyzingCard.hidden = false;
      document.getElementById("live-title").textContent = status.appTitle || "Analyzing Web App Live…";
      document.getElementById("live-stats").textContent =
        (status.viewsCount || 1) + " views · " +
        (status.endpointsCount || 0) + " APIs/WS · " +
        (status.bundlesCount || 0) + " bundles · " +
        (status.coveragePercent || 0) + "% cov";
    } else {
      statusPill.textContent = mode === "COMPLETED" ? "2 Prompts Ready" : "Ready";
      statusPill.className = mode === "COMPLETED" ? "pill done" : "pill";
      idleCard.hidden = false;
      analyzingCard.hidden = true;
    }
  }

  function loadStoredSession() {
    if (!isExt || !chrome.storage || !chrome.storage.local) return;
    chrome.storage.local.get(["exactAppPrefs", "exactAppLastSession"], function (res) {
      if (res && res.exactAppPrefs) {
        var p = res.exactAppPrefs;
        if (p.targetStack) setStackUI(p.targetStack);
        if (typeof p.enableCdp === "boolean") setCdpUI(p.enableCdp);
        if (typeof p.customInstructions === "string" && !customInput.value) {
          customInput.value = p.customInstructions;
        }
      }
      var sess = res && res.exactAppLastSession;
      if (!sess || !sess.prompt1UiDesign || !sess.prompt2CoreLogic) {
        resultsCard.hidden = true;
        return;
      }
      storedSession = sess;
      resultsCard.hidden = false;
      var s = sess.summary || {};
      document.getElementById("res-app-name").textContent = sess.appTitle || "Captured Web App";
      document.getElementById("res-stats").textContent =
        (s.viewsCount || (sess.capturedViews && sess.capturedViews.length) || 1) + " views · " +
        (s.endpointsCount || 0) + " APIs/WS · " +
        (s.bundlesCount || 0) + " AST bundles · " +
        (s.functionsCount || 0) + " handlers";
      document.getElementById("p1-kb").textContent = (sess.prompt1Kb || 0) + " KB";
      document.getElementById("p2-kb").textContent = (sess.prompt2Kb || 0) + " KB";
    });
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

  btnAnalyze.onclick = function () {
    clearError();
    btnAnalyze.disabled = true;
    sendPopupAction(
      {
        type: "START_FULL_ANALYSIS",
        targetStack: targetStack,
        enableCdp: enableCdp,
        customInstructions: customInput.value || ""
      },
      function (resp) {
        btnAnalyze.disabled = false;
        if (!resp || !resp.ok) {
          showError((resp && resp.error) || "Could not analyze this tab. Open an http/https web app first.");
          return;
        }
        window.close();
      }
    );
  };

  btnPickOnly.onclick = function () {
    clearError();
    sendPopupAction({ type: "START_COMPONENT_PICKER" }, function (resp) {
      if (!resp || !resp.ok) {
        showError((resp && resp.error) || "Unable to open component picker on this tab.");
        return;
      }
      window.close();
    });
  };

  btnOpenStudioIdle.onclick = openStudioTab;
  btnOpenStudio.onclick = openStudioTab;

  btnCompileNow.onclick = function () {
    clearError();
    btnCompileNow.disabled = true;
    btnCompileNow.textContent = "Compiling Prompt 1 & Prompt 2…";
    sendPopupAction({ type: "FINISH_AND_COMPILE" }, function (resp) {
      btnCompileNow.disabled = false;
      btnCompileNow.textContent = "✦ Finish & Compile 2 Master AI Prompts";
      if (!resp || !resp.ok) {
        showError((resp && resp.error) || "Compilation failed.");
        return;
      }
      setModeUI({ mode: "COMPLETED" });
      loadStoredSession();
    });
  };

  btnAutoProbe.onclick = function () {
    sendPopupAction({ type: "AUTO_PROBE_SAFE_TABS" }, function () {
      window.close();
    });
  };

  btnPinModal.onclick = function () {
    sendPopupAction({ type: "START_COMPONENT_PICKER" }, function () {
      window.close();
    });
  };

  btnStop.onclick = function () {
    sendPopupAction({ type: "STOP_SESSION" }, function () {
      setModeUI({ mode: "IDLE" });
    });
  };

  btnCopyP1.onclick = async function () {
    if (!storedSession || !storedSession.prompt1UiDesign) return;
    try {
      await navigator.clipboard.writeText(storedSession.prompt1UiDesign);
      btnCopyP1.textContent = "Copied Prompt 1!";
      setTimeout(function () { btnCopyP1.textContent = "Copy Prompt 1 (UI & Motion)"; }, 1500);
    } catch (_) {
      downloadBlob("exactapp-prompt-1-ui-and-motion.md", storedSession.prompt1UiDesign);
    }
  };

  btnDlP1.onclick = function () {
    if (storedSession && storedSession.prompt1UiDesign) {
      downloadBlob("exactapp-v2-prompt-1-ui-and-motion.md", storedSession.prompt1UiDesign);
    }
  };

  if (btnDlHtml) {
    btnDlHtml.onclick = function () {
      if (storedSession && storedSession.standalonePreviewHtml) {
        downloadBlob("exactapp-v2-1to1-ui-preview.html", storedSession.standalonePreviewHtml, "text/html;charset=utf-8");
      }
    };
  }

  btnCopyP2.onclick = async function () {
    if (!storedSession || !storedSession.prompt2CoreLogic) return;
    try {
      await navigator.clipboard.writeText(storedSession.prompt2CoreLogic);
      btnCopyP2.textContent = "Copied Prompt 2!";
      setTimeout(function () { btnCopyP2.textContent = "Copy Prompt 2 (Core Logic)"; }, 1500);
    } catch (_) {
      downloadBlob("exactapp-prompt-2-client-and-server-logic.md", storedSession.prompt2CoreLogic);
    }
  };

  btnDlP2.onclick = function () {
    if (storedSession && storedSession.prompt2CoreLogic) {
      downloadBlob("exactapp-prompt-2-client-and-server-logic.md", storedSession.prompt2CoreLogic);
    }
  };

  loadStoredSession();
  sendPopupAction({ type: "GET_STATUS" }, function (resp) {
    if (resp && resp.ok) {
      setModeUI(resp);
      if (resp.targetStack) setStackUI(resp.targetStack);
      if (typeof resp.enableCdp === "boolean") setCdpUI(resp.enableCdp);
    }
  });
})();
