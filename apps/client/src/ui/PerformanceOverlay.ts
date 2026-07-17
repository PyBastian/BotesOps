import type { PerformanceSnapshot } from "../performance/PerformanceMonitor";
import { PerformanceMonitor } from "../performance/PerformanceMonitor";
import { t } from "../i18n";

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
  private loadTimeMs?: number;

  constructor(config?: Partial<PerformanceOverlayConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.monitor = new PerformanceMonitor(this.config.smoothingFactor);
    this.element.className = "performance-overlay";
    this.element.setAttribute("aria-label", t("Performance status"));
    this.element.append(this.readout);
    this.readout.textContent = t("FPS -- · FRAME -- ms · RTT --");
    if (!this.config.enabled) this.element.classList.add("hidden");
  }

  update(deltaSeconds: number, rtt: number, playerCount = 0) {
    if (!this.config.enabled) return;
    this.monitor.sample(deltaSeconds);
    const now = performance.now();
    if (now - this.lastUpdate < this.config.updateIntervalMs) return;
    this.lastUpdate = now;
    const snapshot = this.monitor.snapshot();
    this.readout.textContent = this.format(snapshot, rtt);
    this.element.dataset.fps = snapshot.fps.toFixed(1);
    this.element.dataset.frameTimeMs = snapshot.frameTimeMs.toFixed(2);
    this.element.dataset.worstFrameTimeMs =
      snapshot.worstFrameTimeMs.toFixed(2);
    this.element.dataset.frameSamples = String(snapshot.sampleCount);
    this.element.dataset.playerCount = String(playerCount);
    this.element.classList.toggle(
      "warning",
      snapshot.fps < 50 && snapshot.fps >= 30,
    );
    this.element.classList.toggle("critical", snapshot.fps < 30);
  }

  markReady(loadTimeMs: number) {
    if (!Number.isFinite(loadTimeMs)) return;
    this.loadTimeMs = Math.max(0, loadTimeMs);
    this.element.dataset.loadTimeMs = this.loadTimeMs.toFixed(0);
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
    if (this.loadTimeMs !== undefined)
      values.push(`LOAD ${Math.round(this.loadTimeMs)} ms`);
    return values.join(" · ");
  }
}
