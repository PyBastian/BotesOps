import type { PerformanceSnapshot } from "../performance/PerformanceMonitor";
import { PerformanceMonitor } from "../performance/PerformanceMonitor";

export interface PerformanceOverlayConfig {
  enabled: boolean;
  updateIntervalMs: number;
  smoothingFactor: number;
  showFps: boolean;
  showFrameTime: boolean;
  showRtt: boolean;
}

const DEFAULT_CONFIG: PerformanceOverlayConfig = {
  enabled: true,
  updateIntervalMs: 250,
  smoothingFactor: 0.12,
  showFps: true,
  showFrameTime: true,
  showRtt: true,
};

export class PerformanceOverlay {
  readonly element = document.createElement("div");
  private readonly readout = document.createElement("span");
  private readonly config: PerformanceOverlayConfig;
  private readonly monitor: PerformanceMonitor;
  private lastUpdate = -Infinity;

  constructor(config?: Partial<PerformanceOverlayConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.monitor = new PerformanceMonitor(this.config.smoothingFactor);
    this.element.className = "performance-overlay";
    this.element.setAttribute("aria-label", "Performance status");
    this.element.append(this.readout);
    this.readout.textContent = "FPS -- · FRAME -- ms · RTT --";
    if (!this.config.enabled) this.element.classList.add("hidden");
  }

  update(deltaSeconds: number, rtt: number) {
    if (!this.config.enabled) return;
    this.monitor.sample(deltaSeconds);
    const now = performance.now();
    if (now - this.lastUpdate < this.config.updateIntervalMs) return;
    this.lastUpdate = now;
    const snapshot = this.monitor.snapshot();
    this.readout.textContent = this.format(snapshot, rtt);
    this.element.classList.toggle(
      "warning",
      snapshot.fps < 50 && snapshot.fps >= 30,
    );
    this.element.classList.toggle("critical", snapshot.fps < 30);
  }

  dispose() {
    this.element.remove();
  }

  private format(snapshot: PerformanceSnapshot, rtt: number) {
    const values: string[] = [];
    if (this.config.showFps) values.push(`FPS ${Math.round(snapshot.fps)}`);
    if (this.config.showFrameTime)
      values.push(`FRAME ${snapshot.frameTimeMs.toFixed(1)} ms`);
    if (this.config.showRtt)
      values.push(`RTT ${rtt > 0 ? `${Math.round(rtt)} ms` : "--"}`);
    return values.join(" · ");
  }
}
