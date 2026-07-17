import {
  DEFAULT_PLAYER_LOADOUT,
  type SailState,
  type PlayerLoadoutSelection,
} from "@game/protocol";
import type { PublicGameConfig } from "@game/config/public";
import type {
  CustomizationPreviewRenderer,
  PreviewConfiguration,
} from "../rendering/CustomizationPreviewRenderer";

export class MenuScene {
  readonly element = document.createElement("div");
  private readonly fallback = document.createElement("canvas");
  private readonly context = this.fallback.getContext("2d");
  private preview?: CustomizationPreviewRenderer;
  private pendingConfiguration: PreviewConfiguration = {};
  private pendingSelection: PlayerLoadoutSelection;
  private pendingSailState?: SailState;
  private pendingAutoRotation = true;
  private readonly reducedMotion = matchMedia(
    "(prefers-reduced-motion: reduce)",
  );
  private readonly resizeObserver = new ResizeObserver(() => this.resize());
  private frame = 0;
  private width = 1;
  private height = 1;
  private disposed = false;

  constructor(
    private readonly host: HTMLElement,
    selection: PlayerLoadoutSelection = DEFAULT_PLAYER_LOADOUT,
    publicConfig?: PublicGameConfig,
    private forceReducedMotion = false,
    private readonly mobile = false,
  ) {
    this.pendingSelection = selection;
    this.element.className = "menu-scene";
    this.element.setAttribute("aria-hidden", "true");
    this.fallback.className = "menu-scene-fallback";
    this.element.append(this.fallback);
    host.prepend(this.element);
    this.element.addEventListener("preview-failed", this.previewFailed);
    this.resizeObserver.observe(this.element);
    document.addEventListener("visibilitychange", this.visibilityChanged);
    this.reducedMotion.addEventListener("change", this.motionChanged);
    this.resize();
    this.start();
    void this.loadPreview(publicConfig);
  }

  dispose() {
    this.disposed = true;
    this.preview?.dispose();
    this.element.removeEventListener("preview-failed", this.previewFailed);
    this.stop();
    this.resizeObserver.disconnect();
    document.removeEventListener("visibilitychange", this.visibilityChanged);
    this.reducedMotion.removeEventListener("change", this.motionChanged);
    this.element.remove();
  }

  setReducedMotion(value: boolean) {
    this.forceReducedMotion = value;
    this.preview?.setReducedMotion(value);
    this.start();
  }

  updateConfiguration(configuration: PreviewConfiguration) {
    Object.assign(this.pendingConfiguration, configuration);
    this.preview?.updateConfiguration(configuration);
  }

  updateLoadout(selection: PlayerLoadoutSelection) {
    this.pendingSelection = selection;
    this.preview?.setSelection(selection);
  }

  setPreviewSail(state: SailState) {
    this.pendingSailState = state;
    this.preview?.setPreviewSail(state);
  }

  startPreviewSail() {
    this.preview?.startPreviewSail();
  }

  stopPreviewSail() {
    this.preview?.stopPreviewSail();
  }

  resetPreviewCamera() {
    this.preview?.resetCamera();
  }

  setPreviewAutoRotation(value: boolean) {
    this.pendingAutoRotation = value;
    this.preview?.setAutoRotation(value);
  }

  resetPreviewPosition() {
    this.preview?.resetPosition();
  }

  private previewFailed = () => {
    if (!this.fallback.isConnected) this.element.prepend(this.fallback);
    this.fallback.hidden = false;
    this.resize();
  };

  private async loadPreview(publicConfig?: PublicGameConfig) {
    try {
      const { CustomizationPreviewRenderer } = await import(
        "../rendering/CustomizationPreviewRenderer"
      );
      if (this.disposed) return;
      const preview = new CustomizationPreviewRenderer(
        this.element,
        this.pendingSelection,
        publicConfig,
        this.forceReducedMotion,
        { menu: true, mobile: this.mobile },
      );
      this.preview = preview;
      preview.updateConfiguration(this.pendingConfiguration);
      if (this.pendingSailState) preview.setPreviewSail(this.pendingSailState);
      preview.setAutoRotation(this.pendingAutoRotation);
      this.fallback.hidden = !preview.failed;
      if (!preview.failed) this.fallback.remove();
    } catch (error) {
      this.fallback.hidden = false;
      if (import.meta.env.DEV) console.warn("Menu preview fallback", error);
    }
  }

  private resize() {
    const ratio = Math.min(devicePixelRatio, 1.5);
    this.width = Math.max(1, this.element.clientWidth);
    this.height = Math.max(1, this.element.clientHeight);
    this.fallback.width = Math.round(this.width * ratio);
    this.fallback.height = Math.round(this.height * ratio);
    this.fallback.style.width = `${this.width}px`;
    this.fallback.style.height = `${this.height}px`;
    this.context?.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.draw(performance.now());
  }

  private start() {
    this.stop();
    this.draw(performance.now());
    if (
      !document.hidden &&
      !this.forceReducedMotion &&
      !this.reducedMotion.matches
    )
      this.frame = requestAnimationFrame(this.render);
  }

  private stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private render = (now: number) => {
    this.draw(now);
    this.frame = requestAnimationFrame(this.render);
  };

  private visibilityChanged = () =>
    document.hidden ? this.stop() : this.start();
  private motionChanged = () => this.start();

  private draw(now: number) {
    const context = this.context;
    if (!context) return;
    const time =
      (this.forceReducedMotion || this.reducedMotion.matches ? 0 : now) * 0.001;
    const horizon = this.height * 0.58;
    const sky = context.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, "#05070d");
    sky.addColorStop(0.55, "#102331");
    sky.addColorStop(1, "#31505b");
    context.fillStyle = sky;
    context.fillRect(0, 0, this.width, horizon);

    const moonX = this.width * 0.72;
    const moonY = this.height * 0.2;
    const moonR = Math.min(this.width, this.height) * 0.075;
    const glow = context.createRadialGradient(
      moonX,
      moonY,
      moonR * 0.2,
      moonX,
      moonY,
      moonR * 2.5,
    );
    glow.addColorStop(0, "#d9e8dfcc");
    glow.addColorStop(0.28, "#a7c9ca55");
    glow.addColorStop(1, "#6fa2ac00");
    context.fillStyle = glow;
    context.fillRect(
      moonX - moonR * 3,
      moonY - moonR * 3,
      moonR * 6,
      moonR * 6,
    );
    context.fillStyle = "#d9dfd2";
    context.beginPath();
    context.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    context.fill();

    this.drawFortress(context, horizon);
    const sea = context.createLinearGradient(0, horizon, 0, this.height);
    sea.addColorStop(0, "#173b49");
    sea.addColorStop(0.35, "#092534");
    sea.addColorStop(1, "#030b12");
    context.fillStyle = sea;
    context.fillRect(0, horizon, this.width, this.height - horizon);
    context.lineWidth = 1;
    for (let row = 0; row < 13; row++) {
      const y = horizon + 8 + (row * (this.height - horizon)) / 13;
      context.strokeStyle = `rgba(${95 + row * 3}, ${155 + row * 2}, ${170 + row * 2}, ${0.13 - row * 0.005})`;
      context.beginPath();
      for (let x = -20; x <= this.width + 20; x += 12) {
        const wave =
          Math.sin(x * 0.028 + time * (0.34 + row * 0.035) + row) *
          (2 + row * 0.28);
        if (x === -20) context.moveTo(x, y + wave);
        else context.lineTo(x, y + wave);
      }
      context.stroke();
    }
    this.drawShip(context, horizon, time);

    const fog = context.createLinearGradient(0, horizon - 30, 0, this.height);
    fog.addColorStop(0, "#b9d1cf10");
    fog.addColorStop(0.45, "#7fa3a318");
    fog.addColorStop(1, "#07101800");
    context.fillStyle = fog;
    context.fillRect(0, horizon - 30, this.width, this.height - horizon + 30);
  }

  private drawFortress(context: CanvasRenderingContext2D, horizon: number) {
    const x = this.width * 0.82;
    context.fillStyle = "#081117";
    context.fillRect(x, horizon - 72, this.width * 0.16, 72);
    context.fillRect(x + 18, horizon - 122, 30, 122);
    context.fillRect(x + 75, horizon - 96, 38, 96);
    context.beginPath();
    context.moveTo(x + 12, horizon - 122);
    context.lineTo(x + 33, horizon - 152);
    context.lineTo(x + 54, horizon - 122);
    context.fill();
    context.fillStyle = "#c4864f";
    context.fillRect(x + 29, horizon - 90, 5, 12);
    context.fillRect(x + 89, horizon - 66, 6, 14);
  }

  private drawShip(
    context: CanvasRenderingContext2D,
    horizon: number,
    time: number,
  ) {
    const scale = Math.max(0.78, Math.min(1.45, this.width / 1050));
    const x = this.width * 0.58;
    const y = horizon + Math.sin(time * 0.55) * 3;
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.fillStyle = "#1c1312";
    context.beginPath();
    context.moveTo(-155, -4);
    context.quadraticCurveTo(-95, 43, 112, 25);
    context.lineTo(166, -12);
    context.quadraticCurveTo(55, 9, -155, -4);
    context.fill();
    context.strokeStyle = "#8f7442";
    context.lineWidth = 3;
    context.stroke();
    context.fillStyle = "#271a17";
    context.fillRect(84, -40, 54, 35);
    context.strokeRect(84, -40, 54, 35);
    for (const mastX of [-42, 45]) {
      context.strokeStyle = "#2a1a15";
      context.lineWidth = 7;
      context.beginPath();
      context.moveTo(mastX, 6);
      context.lineTo(mastX, mastX < 0 ? -164 : -127);
      context.stroke();
    }
    context.fillStyle = "#b7ad91e8";
    context.strokeStyle = "#4f332a";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-38, -151);
    context.quadraticCurveTo(35, -132 + Math.sin(time * 0.7) * 2, 37, -78);
    context.quadraticCurveTo(-2, -62, -38, -76);
    context.closePath();
    context.fill();
    context.stroke();
    context.beginPath();
    context.moveTo(50, -119);
    context.quadraticCurveTo(109, -103 + Math.sin(time * 0.8) * 2, 112, -59);
    context.quadraticCurveTo(79, -49, 50, -62);
    context.closePath();
    context.fillStyle = "#6f2632dd";
    context.fill();
    context.stroke();
    context.strokeStyle = "#8f7442";
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(-42, -155);
    context.lineTo(119, -4);
    context.moveTo(45, -125);
    context.lineTo(-146, -4);
    context.stroke();
    context.fillStyle = "#d39a56";
    for (const lanternX of [-92, 108, 127]) {
      context.shadowColor = "#e59b50";
      context.shadowBlur = 14;
      context.fillRect(lanternX, -15, 5, 7);
    }
    context.restore();
  }
}
