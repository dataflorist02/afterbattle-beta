/** A WebGL2 context that accepts everything and draws nothing, for jsdom (it has none). */
import { vi } from "vitest";

export function fakeGl(renderer = "ANGLE (Synthetic GPU)") {
  const calls = { contexts: 0, draws: 0 };
  const canvases: HTMLCanvasElement[] = [];
  const contextOf = (canvas: HTMLCanvasElement) => {
    if (!canvases.includes(canvas)) {
      canvases.push(canvas);
      calls.contexts += 1;
    }
    return new Proxy(
      {},
      {
        get(_target, name) {
          if (name === "canvas") return canvas;
          if (name === "getParameter") return () => renderer;
          if (name === "drawArrays")
            return () => {
              calls.draws += 1;
            };
          if (/^[A-Z0-9_]+$/.test(String(name))) return 1;
          if (name === "getExtension")
            return () => ({ UNMASKED_RENDERER_WEBGL: 1, loseContext() {} });
          if (/^(get|create)/.test(String(name))) return () => ({});
          return () => undefined;
        },
      },
    );
  };
  const spy = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (
    this: HTMLCanvasElement,
    kind: string,
  ) {
    return kind === "webgl2" ? contextOf(this) : null;
  } as never);
  return { calls, canvases, restore: () => spy.mockRestore() };
}
