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
import { BRAND_COLORS } from "../styles/brandTokens";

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
    sky.addColorStop(0, BRAND_COLORS.abyss);
    sky.addColorStop(0.68, BRAND_COLORS.smoke);
    sky.addColorStop(1, BRAND_COLORS.mutedText);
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
    glow.addColorStop(0, `${BRAND_COLORS.signal}cc`);
    glow.addColorStop(0.28, `${BRAND_COLORS.blood}55`);
    glow.addColorStop(1, `${BRAND_COLORS.crimson}00`);
    context.fillStyle = glow;
    context.fillRect(
      moonX - moonR * 3,
      moonY - moonR * 3,
      moonR * 6,
      moonR * 6,
    );
    context.fillStyle = BRAND_COLORS.signal;
    context.beginPath();
    context.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    context.fill();

    this.drawPort(context, horizon);
    const sea = context.createLinearGradient(0, horizon, 0, this.height);
    sea.addColorStop(0, BRAND_COLORS.smoke);
    sea.addColorStop(0.35, BRAND_COLORS.abyss);
    sea.addColorStop(1, BRAND_COLORS.abyss);
    context.fillStyle = sea;
    context.fillRect(0, horizon, this.width, this.height - horizon);
    context.lineWidth = 1;
    for (let row = 0; row < 13; row++) {
      const y = horizon + 8 + (row * (this.height - horizon)) / 13;
      context.strokeStyle = `${BRAND_COLORS.signal}${Math.round(
        (0.13 - row * 0.005) * 255,
      )
        .toString(16)
        .padStart(2, "0")}`;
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
  }

  private drawPort(context: CanvasRenderingContext2D, horizon: number) {
    const x = this.width * 0.82;
    context.fillStyle = BRAND_COLORS.abyss;
    context.fillRect(x, horizon - 72, this.width * 0.16, 72);
    context.fillRect(x + 18, horizon - 112, 42, 112);
    context.fillRect(x + 80, horizon - 88, 56, 88);
    context.strokeStyle = BRAND_COLORS.abyss;
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(x - 15, horizon - 70);
    context.lineTo(x + 38, horizon - 142);
    context.lineTo(x + 105, horizon - 142);
    context.moveTo(x + 38, horizon - 142);
    context.lineTo(x + 38, horizon - 55);
    context.stroke();
    context.fillStyle = BRAND_COLORS.signal;
    context.fillRect(x + 36, horizon - 105, 5, 12);
    context.fillRect(x + 98, horizon - 58, 6, 14);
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
    context.fillStyle = BRAND_COLORS.abyss;
    context.beginPath();
    context.moveTo(-155, -4);
    context.quadraticCurveTo(-95, 43, 112, 25);
    context.lineTo(166, -12);
    context.quadraticCurveTo(55, 9, -155, -4);
    context.fill();
    context.strokeStyle = BRAND_COLORS.rust;
    context.lineWidth = 3;
    context.stroke();
    context.fillStyle = BRAND_COLORS.smoke;
    context.fillRect(84, -40, 54, 35);
    context.strokeRect(84, -40, 54, 35);
    for (const mastX of [-42, 45]) {
      context.strokeStyle = BRAND_COLORS.abyss;
      context.lineWidth = 7;
      context.beginPath();
      context.moveTo(mastX, 6);
      context.lineTo(mastX, mastX < 0 ? -164 : -127);
      context.stroke();
    }
    context.fillStyle = `${BRAND_COLORS.warmWhite}e8`;
    context.strokeStyle = BRAND_COLORS.rust;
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
    context.fillStyle = `${BRAND_COLORS.blood}dd`;
    context.fill();
    context.stroke();
    context.strokeStyle = BRAND_COLORS.rust;
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(-42, -155);
    context.lineTo(119, -4);
    context.moveTo(45, -125);
    context.lineTo(-146, -4);
    context.stroke();
    context.fillStyle = BRAND_COLORS.signal;
    for (const lanternX of [-92, 108, 127]) {
      context.shadowColor = BRAND_COLORS.signal;
      context.shadowBlur = 14;
      context.fillRect(lanternX, -15, 5, 7);
    }
    context.restore();
  }
}
