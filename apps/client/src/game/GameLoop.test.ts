import { afterEach, describe, expect, it, vi } from "vitest";
import { GameLoop } from "./GameLoop";

describe("GameLoop", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("caps frame time and does not schedule after stopping", () => {
    const frames = new Map<number, FrameRequestCallback>();
    let nextId = 0;
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      const id = ++nextId;
      frames.set(id, callback);
      return id;
    });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));

    const update = vi.fn();
    const loop = new GameLoop(update);
    loop.start();
    const [frameId, callback] = [...frames.entries()][0] ?? [];
    expect(callback).toBeDefined();
    if (frameId) frames.delete(frameId);
    callback?.(performance.now() + 500);

    expect(update).toHaveBeenCalledWith(0.1);
    expect(frames.size).toBe(1);
    loop.stop();
    expect(frames.size).toBe(0);
  });

  it("reports a frame error and stops", () => {
    const frames = new Map<number, FrameRequestCallback>();
    let nextId = 0;
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      const id = ++nextId;
      frames.set(id, callback);
      return id;
    });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));

    const error = new Error("render failed");
    const onError = vi.fn();
    const loop = new GameLoop(() => {
      throw error;
    }, onError);
    loop.start();
    const [frameId, callback] = [...frames.entries()][0] ?? [];
    if (frameId) frames.delete(frameId);
    callback?.(performance.now());

    expect(onError).toHaveBeenCalledWith(error);
    expect(frames.size).toBe(0);
  });
});
