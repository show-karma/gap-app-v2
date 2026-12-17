/**
 * Runs Karma's frame guard against a real DOM. It locks prototypes for the
 * rest of the realm, so it lives in its own file (Vitest isolates files).
 */
import { beforeAll, describe, expect, it } from "vitest";
import { APP_FRAME_GUARD } from "@/src/features/karma-apps/lib/app-frame-guard";

declare global {
  interface Window {
    RTCPeerConnection?: unknown;
  }
}

beforeAll(() => {
  Object.defineProperty(window, "RTCPeerConnection", {
    value: class FakePeerConnection {},
    writable: true,
    configurable: true,
  });
  // Runs the guard as global code, exactly as the frame's <script> would.
  new Function(APP_FRAME_GUARD)();
});

const frame = () => document.createElement("iframe");

describe("frame guard", () => {
  it("removes WebRTC peer connections for good", () => {
    expect(window.RTCPeerConnection).toBeUndefined();
    expect(() => {
      window.RTCPeerConnection = class {};
    }).toThrow(TypeError);
  });

  it.each([
    ["appendChild", () => document.body.appendChild(frame())],
    ["insertBefore", () => document.body.insertBefore(frame(), null)],
    ["append", () => document.body.append(frame())],
    ["prepend", () => document.body.prepend(frame())],
    ["replaceChildren", () => document.createElement("div").replaceChildren(frame())],
    ["before", () => document.createTextNode("x").before(frame())],
    ["insertAdjacentElement", () => document.body.insertAdjacentElement("beforeend", frame())],
    ["Range.insertNode", () => document.createRange().insertNode(frame())],
  ])("refuses to insert a frame with %s", (_label, insert) => {
    expect(insert).toThrow(/Apps cannot add frames/);
  });

  it.each(["object", "embed", "frame", "link", "meta", "base"])("refuses a <%s>", (tag) => {
    expect(() => document.body.appendChild(document.createElement(tag))).toThrow(/Apps cannot add/);
  });

  it("refuses a frame even in a detached subtree, built before it is attached", () => {
    const detached = document.createElement("div");

    expect(() => detached.append(frame())).toThrow(/Apps cannot add frames/);
  });

  it("refuses a frame put into a template's fragment", () => {
    const template = document.createElement("template");

    expect(() => template.content.append(frame())).toThrow(/Apps cannot add frames/);
  });

  it("lets an app build ordinary DOM", () => {
    const list = document.createElement("ul");
    list.append(document.createElement("li"), "text");

    expect(() => document.body.appendChild(list)).not.toThrow();
    expect(document.body.lastChild).toBe(list);
  });

  it("cannot be undone by the app", () => {
    expect(() =>
      Object.defineProperty(Node.prototype, "appendChild", { value: () => null })
    ).toThrow(TypeError);
    expect(() => {
      Element.prototype.matches = () => false;
      document.body.appendChild(frame());
    }).toThrow();
  });

  it("refuses execCommand", () => {
    expect(() => document.execCommand("insertHTML", false, "<iframe></iframe>")).toThrow(
      /Apps cannot add/
    );
  });
});
