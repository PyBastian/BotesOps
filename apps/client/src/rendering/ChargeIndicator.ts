import { CanvasTexture, Sprite, SpriteMaterial, SRGBColorSpace } from "three";

export type ChargeIndicatorState =
  | "CHARGING"
  | "RELOADING"
  | "HIDDEN";

export function chargeIndicatorState(input: {
  alive: boolean;
  connected: boolean;
  charging: boolean;
  reloading: boolean;
}): ChargeIndicatorState {
  if (!input.alive || !input.connected) return "HIDDEN";
  if (input.reloading) return "RELOADING";
  return input.charging ? "CHARGING" : "HIDDEN";
}

export class ChargeIndicator {
  readonly sprite: Sprite;
  private readonly canvas = document.createElement("canvas");
  private readonly context: CanvasRenderingContext2D;
  private readonly texture: CanvasTexture;
  private key = "";
  private full = false;
  private reducedMotion = false;

  constructor() {
    this.canvas.width = 256;
    this.canvas.height = 64;
    this.context = this.canvas.getContext("2d")!;
    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.sprite = new Sprite(
      new SpriteMaterial({
        map: this.texture,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.sprite.name = "LocalCannonChargeIndicator";
    this.sprite.position.set(2.25, 2.15, 0);
    this.sprite.scale.set(3.2, 0.8, 1);
    this.sprite.visible = false;
  }

  set(
    charge: number,
    state: ChargeIndicatorState,
    reducedMotion = false,
  ) {
    const amount = Math.max(0, Math.min(1, charge));
    this.reducedMotion = reducedMotion;
    this.sprite.visible = state !== "HIDDEN";
    if (!this.sprite.visible) return;
    const step = Math.round(amount * 50) / 50;
    const key = `${state}:${step}`;
    if (key === this.key) return;
    this.key = key;
    this.full = state === "CHARGING" && amount >= 0.995;
    const context = this.context;
    context.clearRect(0, 0, 256, 64);
    context.fillStyle = "rgba(3, 13, 20, .88)";
    roundRect(context, 4, 8, 248, 48, 12);
    context.fill();
    context.strokeStyle = "rgba(231, 244, 238, .82)";
    context.lineWidth = 3;
    context.stroke();
    context.save();
    roundRect(context, 10, 14, 236, 36, 8);
    context.clip();
    if (state === "RELOADING") {
      context.fillStyle = "#5b6d91";
      context.fillRect(10, 14, 236, 36);
      context.strokeStyle = "rgba(220,231,255,.3)";
      context.lineWidth = 8;
      for (let x = -30; x < 270; x += 22) {
        context.beginPath();
        context.moveTo(x, 52);
        context.lineTo(x + 30, 12);
        context.stroke();
      }
    } else {
      const gradient = context.createLinearGradient(10, 0, 246, 0);
      gradient.addColorStop(0, "#55d7c2");
      gradient.addColorStop(0.58, "#f0b85c");
      gradient.addColorStop(1, "#ed5d4f");
      context.fillStyle = gradient;
      context.fillRect(10, 14, 236 * amount, 36);
      context.strokeStyle = "rgba(255,255,255,.42)";
      context.lineWidth = 2;
      for (const mark of [0.18, 0.5, 1]) {
        context.beginPath();
        context.moveTo(10 + 236 * mark, 14);
        context.lineTo(10 + 236 * mark, 50);
        context.stroke();
      }
    }
    context.restore();
    this.texture.needsUpdate = true;
  }

  step(time: number) {
    const material = this.sprite.material as SpriteMaterial;
    material.opacity =
      this.full && !this.reducedMotion ? 0.78 + Math.sin(time * 9) * 0.2 : 1;
  }

  dispose() {
    this.texture.dispose();
    (this.sprite.material as SpriteMaterial).dispose();
    this.sprite.removeFromParent();
  }
}

function roundRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}
