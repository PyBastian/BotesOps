export interface LocalControlState {
  throttle: -1 | 0 | 1;
  steering: -1 | 0 | 1;
  pointerScreenX: number;
  pointerScreenY: number;
  aimWorldX: number;
  aimWorldY: number;
  aimWorldZ: number;
  primaryPressed: boolean;
  primaryJustPressed: boolean;
  primaryJustReleased: boolean;
  secondaryPressed: boolean;
  secondaryJustPressed: boolean;
  secondaryJustReleased: boolean;
  recover: boolean;
}
export class BoatInputManager {
  enabled = false;
  private keys = new Set<string>();
  private state: LocalControlState = {
    throttle: 0,
    steering: 0,
    pointerScreenX: 0,
    pointerScreenY: 0,
    aimWorldX: 0,
    aimWorldY: 0,
    aimWorldZ: 0,
    primaryPressed: false,
    primaryJustPressed: false,
    primaryJustReleased: false,
    secondaryPressed: false,
    secondaryJustPressed: false,
      secondaryJustReleased: false,
      recover: false,
  };
  private cancellation = false;
  constructor(
    private canvas: HTMLCanvasElement,
    private ammo: (id: "STANDARD" | "EXPLOSIVE") => void,
    private sail: (direction: -1 | 1) => void,
  ) {
    window.addEventListener("keydown", this.down);
    window.addEventListener("keyup", this.up);
    window.addEventListener("blur", this.clear);
    document.addEventListener("visibilitychange", this.visibility);
    canvas.addEventListener("pointermove", this.move);
    canvas.addEventListener("pointerdown", this.pointerDown);
    window.addEventListener("pointerup", this.pointerUp);
    canvas.addEventListener("contextmenu", this.context);
  }
  setAimWorld(x: number, y: number, z: number) {
    this.state.aimWorldX = x;
    this.state.aimWorldY = y;
    this.state.aimWorldZ = z;
  }
  snapshot(): LocalControlState {
    this.state.throttle = (Number(
      this.keys.has("KeyW") || this.keys.has("ArrowUp"),
    ) - Number(this.keys.has("KeyS") || this.keys.has("ArrowDown"))) as
      | -1
      | 0
      | 1;
    this.state.steering = (Number(
      this.keys.has("KeyA") || this.keys.has("ArrowLeft"),
    ) - Number(this.keys.has("KeyD") || this.keys.has("ArrowRight"))) as
      | -1
      | 0
      | 1;
    const value = { ...this.state };
    value.recover = this.keys.has("KeyR");
    this.state.primaryJustPressed =
      this.state.primaryJustReleased =
      this.state.secondaryJustPressed =
      this.state.secondaryJustReleased =
        false;
    return value;
  }
  consumeCancellation() {
    const value = this.cancellation;
    this.cancellation = false;
    return value;
  }
  dispose() {
    this.clear();
    window.removeEventListener("keydown", this.down);
    window.removeEventListener("keyup", this.up);
    window.removeEventListener("blur", this.clear);
    document.removeEventListener("visibilitychange", this.visibility);
    this.canvas.removeEventListener("pointermove", this.move);
    this.canvas.removeEventListener("pointerdown", this.pointerDown);
    window.removeEventListener("pointerup", this.pointerUp);
    this.canvas.removeEventListener("contextmenu", this.context);
  }
  private down = (e: KeyboardEvent) => {
    if (!this.enabled) return;
    if (e.code === "Digit1") this.ammo("STANDARD");
    else if (e.code === "Digit2") this.ammo("EXPLOSIVE");
    else if (e.code === "KeyQ" && !e.repeat) this.sail(-1);
    else if (e.code === "KeyE" && !e.repeat) this.sail(1);
    else if (!(document.activeElement instanceof HTMLInputElement))
      this.keys.add(e.code);
  };
  private up = (e: KeyboardEvent) => this.keys.delete(e.code);
  private move = (e: PointerEvent) => {
    if (!this.enabled) return;
    this.state.pointerScreenX = e.clientX;
    this.state.pointerScreenY = e.clientY;
  };
  private pointerDown = (e: PointerEvent) => {
    if (!this.enabled) return;
    if (e.button === 0 && !this.state.primaryPressed) {
      this.state.primaryPressed = this.state.primaryJustPressed = true;
    } else if (e.button === 2 && !this.state.secondaryPressed) {
      this.state.secondaryPressed = this.state.secondaryJustPressed = true;
    }
  };
  private pointerUp = (e: PointerEvent) => {
    if (e.button === 0 && this.state.primaryPressed) {
      this.state.primaryPressed = false;
      this.state.primaryJustReleased = true;
    } else if (e.button === 2 && this.state.secondaryPressed) {
      this.state.secondaryPressed = false;
      this.state.secondaryJustReleased = true;
    }
  };
  private clear = () => {
    this.keys.clear();
    if (this.state.primaryPressed || this.state.secondaryPressed)
      this.cancellation = true;
    this.state.primaryPressed = this.state.secondaryPressed = false;
    this.state.primaryJustPressed =
      this.state.primaryJustReleased =
      this.state.secondaryJustPressed =
      this.state.secondaryJustReleased =
        false;
  };
  private visibility = () => {
    if (document.hidden) this.clear();
  };
  private context = (e: Event) => e.preventDefault();
}
