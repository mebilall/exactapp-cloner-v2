// ExactApp Cloner v1.0 — In-Page Liquid-Glass Mission HUD, Spotlight Beacon & Dual-Prompt Drawer Styles
// Palette inspired by ExactMotion v3.1: ink #14171c · mist #e9edf2 · signal blue #2f6bff · live green #30c463

(function () {
  var NS = (globalThis.__ExactApp = globalThis.__ExactApp || {});

  NS.HUD_CSS = [
    ".ea-hud, .ea-topbar, .ea-beacon, .ea-hoverbox, .ea-toast { line-height: 1.4; letter-spacing: normal; word-spacing: normal; text-transform: none; text-align: left; text-indent: 0; font-style: normal; font-weight: 400; font-size: 12px; direction: ltr; }",
    "* { box-sizing: border-box; font-family: 'SF Pro Text', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Inter', sans-serif; -webkit-font-smoothing: antialiased; }",
    "button, input, textarea { font-family: inherit; }",
    "button { cursor: pointer; }",

    /* Spotlight Beacon Ring (highlights unvisited tabs, modals, or canvas tools when user clicks Locate!) */
    ".ea-beacon {",
    "  position: fixed; pointer-events: none; z-index: 2147483646; display: none;",
    "  border: 2.5px solid #2f6bff; border-radius: 14px;",
    "  background: rgba(47, 107, 255, 0.10);",
    "  box-shadow: 0 0 0 2px rgba(255,255,255,0.95), 0 0 0 8px rgba(47,107,255,0.28), 0 14px 36px rgba(47,107,255,0.35);",
    "  animation: eaBeaconPulse 1.3s ease-in-out infinite;",
    "}",
    "@keyframes eaBeaconPulse {",
    "  0%, 100% { box-shadow: 0 0 0 2px rgba(255,255,255,0.95), 0 0 0 6px rgba(47,107,255,0.34), 0 14px 36px rgba(47,107,255,0.35); }",
    "  50% { box-shadow: 0 0 0 2px rgba(255,255,255,0.95), 0 0 0 15px rgba(47,107,255,0.06), 0 14px 36px rgba(47,107,255,0.25); }",
    "}",
    ".ea-beacon-pill {",
    "  position: absolute; bottom: calc(100% + 8px); left: 50%; transform: translateX(-50%); white-space: nowrap;",
    "  background: #14171c; color: #ffffff; border: 1px solid rgba(255,255,255,0.28); border-radius: 999px;",
    "  padding: 4px 12px; font-size: 11px; font-weight: 700; box-shadow: 0 8px 24px rgba(20,23,28,0.4);",
    "}",

    /* Component Picker Hover Highlight */
    ".ea-hoverbox {",
    "  position: fixed; pointer-events: none; z-index: 2147483645; display: none;",
    "  border: 2px solid #2f6bff; border-radius: 12px; background: rgba(47, 107, 255, 0.08);",
    "  box-shadow: 0 0 0 1.5px rgba(255,255,255,0.9), 0 10px 30px rgba(47,107,255,0.24);",
    "}",
    ".ea-hover-tag {",
    "  position: absolute; top: -28px; left: 0; white-space: nowrap;",
    "  background: rgba(20,23,28,0.9); color: #fff; border-radius: 999px; padding: 3px 10px;",
    "  font-size: 10.5px; font-weight: 650; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;",
    "  border: 1px solid rgba(255,255,255,0.25);",
    "}",

    /* Top Picker Bar */
    ".ea-topbar {",
    "  position: fixed; top: 14px; left: 50%; transform: translateX(-50%); pointer-events: auto; z-index: 2147483647;",
    "  display: none; align-items: center; gap: 8px; padding: 6px 10px 6px 16px; border-radius: 999px;",
    "  background: rgba(20,23,28,0.86); color: #ffffff; border: 1px solid rgba(255,255,255,0.24);",
    "  backdrop-filter: blur(24px) saturate(180%); -webkit-backdrop-filter: blur(24px) saturate(180%);",
    "  box-shadow: inset 0 1px 0 rgba(255,255,255,0.22), 0 22px 54px rgba(20,23,28,0.42);",
    "}",
    ".ea-tb-btn {",
    "  border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.12); color: #fff;",
    "  border-radius: 999px; padding: 5px 11px; font-size: 11px; font-weight: 600;",
    "}",
    ".ea-tb-btn:hover { background: rgba(255,255,255,0.24); }",

    /* Floating Liquid-Glass Mission HUD */
    ".ea-hud {",
    "  position: fixed; right: 18px; bottom: 18px; width: 418px; max-width: calc(100vw - 24px); max-height: calc(100vh - 28px);",
    "  overflow-y: auto; pointer-events: auto; z-index: 2147483647; display: none; color: #14171c;",
    "  background: linear-gradient(160deg, rgba(246, 248, 251, 0.90), rgba(226, 232, 239, 0.84));",
    "  border: 1px solid rgba(255, 255, 255, 0.9); border-radius: 26px; padding: 15px;",
    "  backdrop-filter: blur(28px) saturate(185%); -webkit-backdrop-filter: blur(28px) saturate(185%);",
    "  box-shadow: inset 0 1.5px 0 rgba(255,255,255,0.96), 0 0 0 1px rgba(20,23,28,0.09), 0 28px 68px rgba(20,23,28,0.34);",
    "}",
    ".ea-hud.minimized { width: 280px; padding: 11px 14px; border-radius: 999px; overflow: hidden; }",
    ".ea-hud-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; cursor: grab; user-select: none; }",
    ".ea-hud-head:active { cursor: grabbing; }",
    ".ea-brand { display: flex; align-items: center; gap: 9px; min-width: 0; font-size: 13.5px; font-weight: 700; color: #14171c; }",
    ".ea-dot { width: 9px; height: 9px; border-radius: 999px; background: #30c463; box-shadow: 0 0 0 3px rgba(48,196,99,0.24); animation: eaPulse 1.5s infinite ease-in-out; flex: 0 0 auto; }",
    ".ea-dot.done { background: #2f6bff; box-shadow: 0 0 0 3px rgba(47,107,255,0.24); animation: none; }",
    "@keyframes eaPulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.52; transform: scale(0.82); } }",
    ".ea-head-actions { display: flex; align-items: center; gap: 5px; flex: 0 0 auto; }",
    ".ea-icon-btn { display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.95); background: rgba(255,255,255,0.68); color: #14171c; font-size: 12px; font-weight: 700; box-shadow: 0 1px 3px rgba(20,23,28,0.1); }",
    ".ea-icon-btn:hover { background: #ffffff; }",

    /* Status & Coverage Card */
    ".ea-cov-card { margin-top: 11px; background: rgba(20,23,28,0.88); color: #ffffff; border-radius: 18px; padding: 11px 13px; border: 1px solid rgba(255,255,255,0.18); box-shadow: inset 0 1px 0 rgba(255,255,255,0.14), 0 8px 20px rgba(20,23,28,0.2); }",
    ".ea-cov-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 7px; }",
    ".ea-cov-title { font-size: 11.5px; font-weight: 650; color: rgba(255,255,255,0.92); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }",
    ".ea-cov-pct { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px; font-weight: 700; color: #30c463; background: rgba(48,196,99,0.16); border: 1px solid rgba(48,196,99,0.38); padding: 2px 8px; border-radius: 999px; }",
    ".ea-progress-track { height: 6px; border-radius: 999px; background: rgba(255,255,255,0.14); overflow: hidden; }",
    ".ea-progress-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #2f6bff, #30c463); transition: width 240ms ease; }",
    ".ea-cov-sub { margin-top: 6px; font-size: 10.5px; color: rgba(255,255,255,0.65); display: flex; align-items: center; justify-content: space-between; }",

    /* Live Telemetry Grid */
    ".ea-metrics { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 10px; }",
    ".ea-metric { background: rgba(255,255,255,0.66); border: 1px solid rgba(255,255,255,0.95); border-radius: 14px; padding: 6px 8px; box-shadow: inset 0 1px 0 #fff, 0 1px 3px rgba(20,23,28,0.06); }",
    ".ea-metric-k { font-size: 9px; font-weight: 650; text-transform: uppercase; letter-spacing: 0.04em; color: rgba(20,23,28,0.56); }",
    ".ea-metric-v { font-size: 13px; font-weight: 700; color: #14171c; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; margin-top: 2px; }",

    /* Guided Exploration Missions Box */
    ".ea-section-label { display: flex; align-items: center; justify-content: space-between; margin: 11px 2px 6px; font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: rgba(20,23,28,0.62); }",
    ".ea-missions { display: flex; flex-direction: column; gap: 6px; max-height: 176px; overflow-y: auto; padding-right: 2px; }",
    ".ea-mission { display: flex; align-items: center; justify-content: space-between; gap: 8px; background: rgba(255,255,255,0.72); border: 1px solid rgba(255,255,255,0.96); border-radius: 14px; padding: 7px 9px; box-shadow: 0 2px 6px rgba(20,23,28,0.05); }",
    ".ea-mission-info { min-width: 0; flex: 1; }",
    ".ea-mission-title { font-size: 11.5px; font-weight: 650; color: #14171c; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }",
    ".ea-mission-sub { font-size: 10px; color: rgba(20,23,28,0.58); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-top: 1px; }",
    ".ea-mission-tag { display: inline-block; font-size: 9px; font-weight: 700; text-transform: uppercase; padding: 1px 6px; border-radius: 999px; background: rgba(47,107,255,0.12); color: #1d4ed8; margin-right: 5px; }",
    ".ea-locate-btn { flex: 0 0 auto; border: 1px solid rgba(47,107,255,0.3); background: rgba(47,107,255,0.10); color: #1d4ed8; border-radius: 999px; padding: 4px 10px; font-size: 10.5px; font-weight: 700; transition: background 140ms ease; }",
    ".ea-locate-btn:hover { background: #2f6bff; color: #ffffff; }",
    ".ea-empty-ok { background: rgba(48,196,99,0.14); border: 1px solid rgba(48,196,99,0.35); color: #0d6b31; border-radius: 14px; padding: 9px 11px; font-size: 11.5px; font-weight: 600; }",

    /* Buttons */
    ".ea-btn-row { display: flex; gap: 6px; margin-top: 9px; }",
    ".ea-btn { flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 6px; border-radius: 999px; padding: 8px 11px; font-size: 11.5px; font-weight: 650; border: 1px solid rgba(255,255,255,0.95); background: linear-gradient(180deg, rgba(255,255,255,0.92), rgba(240,243,247,0.72)); color: #14171c; box-shadow: inset 0 1px 0 #fff, 0 3px 10px rgba(20,23,28,0.09); transition: transform 120ms ease, filter 120ms ease; }",
    ".ea-btn:hover:not(:disabled) { filter: brightness(1.03); transform: translateY(-1px); }",
    ".ea-btn:disabled { opacity: 0.6; cursor: wait; }",
    ".ea-btn-hero { width: 100%; margin-top: 10px; padding: 11px 15px; font-size: 12.5px; font-weight: 700; color: #ffffff; background: linear-gradient(180deg, #4d82ff 0%, #2f6bff 55%, #2459e6 100%); border-color: rgba(255,255,255,0.5); box-shadow: inset 0 1.5px 0 rgba(255,255,255,0.5), 0 10px 24px rgba(47,107,255,0.34); }",
    ".ea-btn-green { color: #ffffff; background: linear-gradient(180deg, #39cf6d, #24a852); border-color: rgba(255,255,255,0.45); box-shadow: inset 0 1px 0 rgba(255,255,255,0.45), 0 8px 20px rgba(48,196,99,0.3); }",
    ".ea-btn-dark { color: #ffffff; background: linear-gradient(180deg, #2a2f38, #14171c); border-color: rgba(255,255,255,0.2); }",

    /* Dual-Prompt Result Cards inside HUD */
    ".ea-prompt-card { margin-top: 9px; background: rgba(255,255,255,0.76); border: 1px solid #ffffff; border-radius: 18px; padding: 10px 12px; box-shadow: 0 4px 14px rgba(20,23,28,0.07); }",
    ".ea-prompt-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 5px; }",
    ".ea-prompt-badge { font-size: 10px; font-weight: 750; text-transform: uppercase; letter-spacing: 0.04em; padding: 2px 8px; border-radius: 999px; }",
    ".ea-prompt-badge.p1 { background: rgba(47,107,255,0.14); color: #1d4ed8; }",
    ".ea-prompt-badge.p2 { background: rgba(48,196,99,0.18); color: #0d6b31; }",
    ".ea-prompt-kb { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10.5px; font-weight: 650; color: rgba(20,23,28,0.62); }",
    ".ea-prompt-title { font-size: 12.5px; font-weight: 700; color: #14171c; margin-bottom: 4px; }",
    ".ea-prompt-preview { background: rgba(20,23,28,0.88); color: rgba(255,255,255,0.84); border-radius: 12px; padding: 7px 9px; max-height: 76px; overflow-y: auto; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10px; line-height: 1.45; white-space: pre-wrap; word-break: break-word; margin-bottom: 7px; }",

    /* Live Flight-Recorder Activity Stream */
    ".ea-feed { display: flex; flex-direction: column; gap: 4px; max-height: 108px; overflow-y: auto; background: rgba(20,23,28,0.06); border: 1px solid rgba(255,255,255,0.8); border-radius: 14px; padding: 7px 9px; }",
    ".ea-feed-item { display: flex; align-items: center; gap: 6px; font-size: 10.5px; color: #14171c; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }",
    ".ea-feed-icon { flex: 0 0 auto; font-size: 11px; }",
    ".ea-feed-empty { font-size: 10.5px; color: rgba(20,23,28,0.52); font-style: italic; }",

    /* Toast */
    ".ea-toast {",
    "  position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%); pointer-events: none; z-index: 2147483647; display: none;",
    "  background: rgba(20,23,28,0.9); color: #ffffff; border: 1px solid rgba(255,255,255,0.25); border-radius: 999px;",
    "  padding: 9px 18px; font-size: 12px; font-weight: 650; white-space: nowrap; box-shadow: 0 16px 40px rgba(20,23,28,0.38);",
    "}"
  ].join("\n");
})();
