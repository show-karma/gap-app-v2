/**
 * Karma's own script, run in the app's frame before the app's code. The
 * frame's policy blocks every network API it can name, but two channels sit
 * outside any policy directive browsers enforce today:
 *
 * - WebRTC: a peer connection's STUN/TURN traffic is not covered by
 *   `connect-src`, so this removes the peer-connection constructors.
 * - A fresh realm: an `about:blank` child frame is not fetched, so no policy
 *   blocks it, and it would carry pristine copies of those constructors. This
 *   refuses every way of inserting a frame, object or embed into the document,
 *   along with `<link>` (preconnect and prefetch hints) and `<meta>`.
 *
 * Everything it relies on is captured before the app runs, and every
 * replacement is locked (not writable, not configurable), so the app cannot
 * undo it. Verified in Chromium and WebKit: see the plan doc's probe.
 *
 * Its SHA-256 is pinned below so the frame's policy can allow exactly this
 * text; a unit test recomputes it.
 */
export const APP_FRAME_GUARD = `(() => {
  "use strict";
  const apply = Reflect.apply;
  const define = Object.defineProperty;
  const nodeType = Object.getOwnPropertyDescriptor(Node.prototype, "nodeType").get;
  const matches = Element.prototype.matches;
  const elementQuery = Element.prototype.querySelector;
  const fragmentQuery = DocumentFragment.prototype.querySelector;
  const BLOCKED = "iframe,frame,frameset,object,embed,portal,fencedframe,link,meta,base";
  const lock = (target, key, value) =>
    define(target, key, { value, writable: false, enumerable: false, configurable: false });
  const carriesBlocked = (node) => {
    if (node === null || typeof node !== "object") return false;
    let type;
    try { type = apply(nodeType, node, []); } catch { return false; }
    if (type === 1) return apply(matches, node, [BLOCKED]) || apply(elementQuery, node, [BLOCKED]) !== null;
    if (type === 11) return apply(fragmentQuery, node, [BLOCKED]) !== null;
    return false;
  };
  const refuse = () => {
    throw new DOMException("Apps cannot add frames, objects, links or meta elements", "NotSupportedError");
  };
  const guardInsertion = (proto, name) => {
    const original = proto[name];
    if (typeof original !== "function") return;
    lock(proto, name, function (...args) {
      for (const arg of args) if (carriesBlocked(arg)) refuse();
      return apply(original, this, args);
    });
  };
  for (const name of ["appendChild", "insertBefore", "replaceChild"]) guardInsertion(Node.prototype, name);
  for (const proto of [Element.prototype, Document.prototype, DocumentFragment.prototype]) {
    for (const name of ["append", "prepend", "replaceChildren", "moveBefore"]) guardInsertion(proto, name);
  }
  for (const proto of [Element.prototype, CharacterData.prototype, DocumentType.prototype]) {
    for (const name of ["before", "after", "replaceWith"]) guardInsertion(proto, name);
  }
  guardInsertion(Element.prototype, "insertAdjacentElement");
  guardInsertion(Range.prototype, "insertNode");
  guardInsertion(Range.prototype, "surroundContents");
  for (const name of ["setHTML", "setHTMLUnsafe"]) {
    for (const proto of [Element.prototype, ShadowRoot.prototype]) if (name in proto) lock(proto, name, refuse);
  }
  lock(Document.prototype, "execCommand", refuse);
  for (const name of [
    "RTCPeerConnection",
    "webkitRTCPeerConnection",
    "RTCIceTransport",
    "RTCIceGatherer",
    "RTCDataChannel",
    "RTCRtpTransceiver",
  ]) {
    if (name in window) lock(window, name, undefined);
  }
})();`;

export const APP_FRAME_GUARD_SHA256 = "03Y9JFzDUpWXglDijCo0SIXZDaDv3xMMe3wdzxk8RAU=";

/** The wrapper document's only style: the app's frame fills it exactly. */
export const APP_WRAPPER_STYLE =
  "html,body{margin:0;height:100%;overflow:hidden}iframe{display:block;border:0;width:100%;height:100%}";

export const APP_WRAPPER_STYLE_SHA256 = "a3iBUGpDuyYq1xF8R1e6mnEJzTaEaKDFiA2NFaTz3Mk=";
