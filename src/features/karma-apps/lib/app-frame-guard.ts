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
 * It also refuses every HTML-string sink (innerHTML, document.write and the
 * rest) and checks the setters that take a node (`document.body`, a table's
 * caption, head and foot), so it does not rely on the engine enforcing the
 * policy's Trusted Types directive. XSLTProcessor, which builds element trees
 * from XML, is removed.
 *
 * Everything it uses at call time is captured before the app runs and called
 * without iterators or other prototype methods the app could replace, and
 * every replacement is locked (not writable, not configurable). Its last act
 * is to lock `window.__karmaFrameGuard`; every app bundle checks that marker
 * before running any app code (gap-indexer `FRAME_CHECK_SOURCE`), so a guard
 * that failed part-way stops the app. Verified in Chromium and WebKit: see
 * the plan doc's probe.
 *
 * Its SHA-256 is pinned below so the frame's policy can allow exactly this
 * text; a unit test recomputes it.
 */
export const APP_FRAME_GUARD = `(() => {
  "use strict";
  const apply = Reflect.apply;
  const define = Object.defineProperty;
  const describe = Object.getOwnPropertyDescriptor;
  const Refusal = DOMException;
  const nodeType = describe(Node.prototype, "nodeType").get;
  const matches = Element.prototype.matches;
  const elementQuery = Element.prototype.querySelector;
  const fragmentQuery = DocumentFragment.prototype.querySelector;
  const BLOCKED = "iframe,frame,frameset,object,embed,portal,fencedframe,link,meta,base";
  const lock = (target, key, value) =>
    define(target, key, { value, writable: false, enumerable: false, configurable: false });
  const carriesBlocked = (node) => {
    if (node === null || typeof node !== "object") return false;
    let type;
    // Fail closed: an object whose node type cannot be read is refused (apps
    // only pass nodes and strings), and an error such as a stack overflow
    // reaches the caller instead of being read as "allowed".
    try { type = apply(nodeType, node, []); } catch { return true; }
    if (type === 1) return apply(matches, node, [BLOCKED]) || apply(elementQuery, node, [BLOCKED]) !== null;
    if (type === 11) return apply(fragmentQuery, node, [BLOCKED]) !== null;
    return false;
  };
  const refuse = () => {
    throw new Refusal("Apps cannot add frames, objects, links or meta elements, or HTML from strings", "NotSupportedError");
  };
  const guardInsertion = (proto, name) => {
    const original = proto[name];
    if (typeof original !== "function") return;
    lock(proto, name, function (...args) {
      for (let i = 0; i < args.length; i += 1) if (carriesBlocked(args[i])) refuse();
      return apply(original, this, args);
    });
  };
  const refuseMethod = (target, name) => {
    if (target) lock(target, name, refuse);
  };
  const guardSetter = (proto, name, check) => {
    const original = proto ? describe(proto, name) : undefined;
    if (original === undefined || original.set === undefined) return;
    const set = original.set;
    define(proto, name, {
      get: original.get,
      set(value) {
        if (check(value)) refuse();
        apply(set, this, [value]);
      },
      enumerable: original.enumerable,
      configurable: false,
    });
  };
  const always = () => true;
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
  guardSetter(Document.prototype, "body", carriesBlocked);
  for (const name of ["caption", "tHead", "tFoot"]) guardSetter(HTMLTableElement.prototype, name, carriesBlocked);
  for (const proto of [Element.prototype, HTMLElement.prototype, ShadowRoot.prototype]) {
    for (const name of ["innerHTML", "outerHTML"]) guardSetter(proto, name, always);
  }
  guardSetter(HTMLIFrameElement.prototype, "srcdoc", always);
  for (const proto of [Element.prototype, ShadowRoot.prototype]) {
    for (const name of ["insertAdjacentHTML", "setHTML", "setHTMLUnsafe"]) refuseMethod(proto, name);
  }
  for (const name of ["write", "writeln", "open", "execCommand"]) refuseMethod(Document.prototype, name);
  for (const name of ["parseHTML", "parseHTMLUnsafe"]) refuseMethod(Document, name);
  refuseMethod(Range.prototype, "createContextualFragment");
  refuseMethod(DOMParser.prototype, "parseFromString");
  for (const name of [
    "RTCPeerConnection",
    "webkitRTCPeerConnection",
    "RTCIceTransport",
    "RTCIceGatherer",
    "RTCDataChannel",
    "RTCRtpTransceiver",
    "XSLTProcessor",
  ]) {
    if (name in window) lock(window, name, undefined);
  }
  lock(window, "__karmaFrameGuard", true);
})();`;

export const APP_FRAME_GUARD_SHA256 = "4upk67o8HSjvAR3dv4GHRsk6s+ZRdauMmocOU3Y4tWo=";

/** The wrapper document's only style: the app's frame fills it exactly. */
export const APP_WRAPPER_STYLE =
  "html,body{margin:0;height:100%;overflow:hidden}iframe{display:block;border:0;width:100%;height:100%}";

export const APP_WRAPPER_STYLE_SHA256 = "a3iBUGpDuyYq1xF8R1e6mnEJzTaEaKDFiA2NFaTz3Mk=";
