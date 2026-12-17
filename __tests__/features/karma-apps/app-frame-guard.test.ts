/**
 * Runs Karma's frame guard against a real DOM. It locks prototypes for the
 * rest of the realm, so it lives in its own file (Vitest isolates files).
 */
import { beforeAll, describe, expect, it } from "vitest";
import { APP_FRAME_GUARD } from "@/src/features/karma-apps/lib/app-frame-guard";

declare global {
  interface Window {
    RTCPeerConnection?: unknown;
    XSLTProcessor?: unknown;
    __karmaFrameGuard?: unknown;
  }
}

beforeAll(() => {
  Object.defineProperty(window, "RTCPeerConnection", {
    value: class FakePeerConnection {},
    writable: true,
    configurable: true,
  });
  Object.defineProperty(window, "XSLTProcessor", {
    value: class FakeXsltProcessor {},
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

  describe("when the app has replaced array iteration", () => {
    /**
     * The original bypass: an iterator that yields nothing for the arguments
     * array the guard receives, so a `for...of` check saw no arguments. It is
     * aimed at arrays holding the inserted node only, because jsdom's own DOM
     * code iterates too (a browser's native code does not; the plan doc's
     * browser probe breaks iteration for every array).
     */
    function withIterationHiding(target: Node, insert: () => void): unknown {
      const original = Array.prototype[Symbol.iterator];
      Array.prototype[Symbol.iterator] = function (this: unknown[]) {
        if (this[0] === target) return [][Symbol.iterator].call([]);
        return original.call(this);
      } as typeof original;
      try {
        insert();
        return null;
      } catch (error) {
        return error;
      } finally {
        Array.prototype[Symbol.iterator] = original;
      }
    }

    it("still refuses a frame", () => {
      const element = frame();

      const error = withIterationHiding(element, () => document.body.append(element));

      expect(String(error)).toMatch(/Apps cannot add frames/);
    });

    it("still refuses a <link>", () => {
      const element = document.createElement("link");

      const error = withIterationHiding(element, () => document.head.append(element));

      expect(String(error)).toMatch(/Apps cannot add/);
    });
  });

  it.each([
    [
      "innerHTML",
      () => {
        document.createElement("div").innerHTML = "<iframe></iframe>";
      },
    ],
    [
      "outerHTML",
      () => {
        const holder = document.createElement("div");
        holder.append(document.createElement("span"));
        (holder.firstChild as Element).outerHTML = "<iframe></iframe>";
      },
    ],
    [
      "a shadow root's innerHTML",
      () => {
        document.createElement("div").attachShadow({ mode: "open" }).innerHTML =
          "<iframe></iframe>";
      },
    ],
    [
      "insertAdjacentHTML",
      () => document.body.insertAdjacentHTML("beforeend", "<iframe></iframe>"),
    ],
    ["document.write", () => document.write("<iframe></iframe>")],
    ["document.open", () => document.open()],
    ["createContextualFragment", () => document.createRange().createContextualFragment("<iframe>")],
    ["DOMParser", () => new DOMParser().parseFromString("<iframe></iframe>", "text/html")],
    [
      "an iframe's srcdoc",
      () => {
        document.createElement("iframe").srcdoc = "<p>x</p>";
      },
    ],
  ])("refuses HTML from strings: %s", (_label, sink) => {
    expect(sink).toThrow(/HTML from strings/);
  });

  it("still lets an app read innerHTML", () => {
    const holder = document.createElement("div");
    holder.append(document.createElement("b"));

    expect(holder.innerHTML).toBe("<b></b>");
  });

  it("refuses a frameset as the document body", () => {
    expect(() => {
      document.body = document.createElement("frameset") as HTMLElement;
    }).toThrow(/Apps cannot add/);
  });

  it("still lets an app set a table caption", () => {
    const table = document.createElement("table");
    const caption = document.createElement("caption");

    table.caption = caption;

    expect(table.caption).toBe(caption);
  });

  it("removes XSLTProcessor, which builds element trees from XML", () => {
    expect(window.XSLTProcessor).toBeUndefined();
  });

  it("locks its marker last, for the bundle's start check", () => {
    const marker = Object.getOwnPropertyDescriptor(window, "__karmaFrameGuard");

    expect(marker).toMatchObject({ value: true, writable: false, configurable: false });
  });

  it.each([
    ["a proxy around a frame", () => new Proxy(frame(), {})],
    ["a plain object", () => ({})],
  ])("refuses %s, whose node type cannot be read", (_label, make) => {
    const value = make() as unknown as Node;

    expect(() => document.body.append(value)).toThrow(/Apps cannot add/);
  });

  it("lets an app append text", () => {
    const holder = document.createElement("p");

    holder.append("plain text", 42 as unknown as string);

    expect(holder.textContent).toBe("plain text42");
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
