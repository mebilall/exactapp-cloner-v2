// ExactApp Cloner v1.0 — Early capture-phase input relay (isolated world, document_start)
//
// Registers first-in-line capture listeners before any web app bundle executes so that when the
// user enters Component / Modal Pick Mode, clicks and pointerleave events do not dismiss open
// dropdowns, command palettes, context menus, or floating inspector popovers. Press `I` while
// picking to temporarily hand input back to the live web app.

(function () {
  var NS = (globalThis.__ExactApp = globalThis.__ExactApp || {});
  if (NS.EarlyGuardInstalled) return;
  NS.EarlyGuardInstalled = true;
  NS.inputGuard = NS.inputGuard || null;

  var TYPES = [
    "pointerdown",
    "mousedown",
    "pointerup",
    "mouseup",
    "click",
    "dblclick",
    "auxclick",
    "contextmenu",
    "pointermove",
    "mousemove",
    "pointerout",
    "pointerleave",
    "mouseout",
    "mouseleave",
    "focusout",
    "blur",
    "keydown"
  ];

  function relay(ev) {
    var guard = NS.inputGuard;
    if (guard) guard(ev);
  }

  for (var i = 0; i < TYPES.length; i++) {
    window.addEventListener(TYPES[i], relay, true);
  }
})();
