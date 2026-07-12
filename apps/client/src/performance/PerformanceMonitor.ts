export interface PerformanceSnapshot {
  fps: number;
  frameTimeMs: number;
}

export class PerformanceMonitor {
  private fps = 60;
  private frameTimeMs = 1000 / 60;

  constructor(private readonly smoothingFactor = 0.12) {}

  sample(deltaSeconds: number) {
    const frameTimeMs =
      Number.isFinite(deltaSeconds) && deltaSeconds >= 0
        ? Math.min(1000, deltaSeconds * 1000)
        : this.frameTimeMs;
    const fps = 1000 / Math.max(1, frameTimeMs);
    this.frameTimeMs += (frameTimeMs - this.frameTimeMs) * this.smoothingFactor;
    this.fps += (fps - this.fps) * this.smoothingFactor;
  }

  snapshot(): PerformanceSnapshot {
    return { fps: this.fps, frameTimeMs: this.frameTimeMs };
  }
}
