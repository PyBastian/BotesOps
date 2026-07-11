import type { Position2 } from "@game/protocol";
export class InputManager {
  enabled = false;
  aim: Position2 = { x: 0, z: 0 };
  private keys = new Set<string>();
  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly project: (event: PointerEvent) => Position2 | null,
    private readonly ping: (point: Position2) => void,
    private readonly neutral: () => void,
  ) {
    window.addEventListener("keydown", this.keyDown);
    window.addEventListener("keyup", this.keyUp);
    window.addEventListener("blur", this.clear);
    document.addEventListener("visibilitychange", this.visibility);
    canvas.addEventListener("pointermove", this.pointerMove);
    canvas.addEventListener("pointerdown", this.pointerDown);
    canvas.addEventListener("contextmenu", this.context);
  }
  movement(): { moveX: -1 | 0 | 1; moveZ: -1 | 0 | 1 } {
    const x =
      Number(this.keys.has("KeyD") || this.keys.has("ArrowRight")) -
      Number(this.keys.has("KeyA") || this.keys.has("ArrowLeft"));
    const z =
      Number(this.keys.has("KeyS") || this.keys.has("ArrowDown")) -
      Number(this.keys.has("KeyW") || this.keys.has("ArrowUp"));
    return { moveX: x as -1 | 0 | 1, moveZ: z as -1 | 0 | 1 };
  }
  dispose(): void {
    this.clear();
    window.removeEventListener("keydown", this.keyDown);
    window.removeEventListener("keyup", this.keyUp);
    window.removeEventListener("blur", this.clear);
    document.removeEventListener("visibilitychange", this.visibility);
    this.canvas.removeEventListener("pointermove", this.pointerMove);
    this.canvas.removeEventListener("pointerdown", this.pointerDown);
    this.canvas.removeEventListener("contextmenu", this.context);
  }
  private typing = () => {
    const el = document.activeElement;
    return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
  };
  private keyDown = (event: KeyboardEvent) => {
    if (this.enabled && !this.typing()) this.keys.add(event.code);
  };
  private keyUp = (event: KeyboardEvent) => {
    this.keys.delete(event.code);
  };
  private clear = () => {
    if (this.keys.size) this.neutral();
    this.keys.clear();
  };
  private visibility = () => {
    if (document.hidden) this.clear();
  };
  private pointerMove = (event: PointerEvent) => {
    if (!this.enabled) return;
    const point = this.project(event);
    if (point) this.aim = point;
  };
  private pointerDown = (event: PointerEvent) => {
    if (this.enabled && event.button === 0) {
      const point = this.project(event);
      if (point) this.ping(point);
    }
  };
  private context = (event: Event) => event.preventDefault();
}
