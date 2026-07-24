import type { LocalPlayerProfile } from "../../profile/PlayerProfile";
import { BoatInputManager } from "../naval/BoatInputManager";
import { t } from "../../i18n";

export interface MobileControlsCallbacks {
  zoom: (delta: number) => void;
  pause: () => void;
}

export class MobileControlsView {
  readonly element = document.createElement("section");
  private readonly joystick = document.createElement("div");
  private readonly knob = document.createElement("span");
  private readonly aim = document.createElement("button");
  private readonly aimVector = document.createElement("span");
  private readonly charge = document.createElement("progress");
  private readonly recoveryProgress = document.createElement("progress");
  private readonly recovery: HTMLButtonElement;
  private readonly input: BoatInputManager;
  private readonly canvas: HTMLCanvasElement;
  private readonly callbacks: MobileControlsCallbacks;
  private settings: LocalPlayerProfile["mobileControls"];
  private joystickPointer: number | undefined;
  private aimPointer: number | undefined;
  private blocked = false;
  private paused = false;
  private recoveryTimer?: number;
  private recoveryStartedAt = 0;

  constructor(
    canvas: HTMLCanvasElement,
    input: BoatInputManager,
    settings: LocalPlayerProfile["mobileControls"],
    callbacks: MobileControlsCallbacks,
  ) {
    this.canvas = canvas;
    this.input = input;
    this.settings = settings;
    this.callbacks = callbacks;
    this.recovery = this.recoveryButton();
    this.element.className = "mobile-controls";
    this.element.dataset.mobileControls = "true";
    this.build();
    this.applySettings();
  }

  setSettings(settings: LocalPlayerProfile["mobileControls"]) {
    this.settings = settings;
    this.applySettings();
  }

  setBlocked(value: boolean) {
    this.blocked = value;
    this.element.dataset.blocked = String(value);
    if (value) this.cancelAll();
  }

  setPaused(value: boolean) {
    this.paused = value;
    this.element.dataset.paused = String(value);
    if (value) this.cancelAll();
  }

  update(charge: number, reloading: boolean) {
    this.charge.value = charge;
    this.charge.classList.toggle("is-reloading", reloading);
  }

  setRecoveryAvailable(value: boolean) {
    this.recovery.hidden = !value;
  }

  dispose() {
    if (this.recoveryTimer) window.clearInterval(this.recoveryTimer);
    this.cancelAll();
    this.element.remove();
  }

  private build() {
    const joystickLabel = document.createElement("span");
    joystickLabel.className = "mobile-control-label";
    joystickLabel.textContent = t("SAIL / STEER");
    this.joystick.className = "mobile-joystick";
    this.joystick.dataset.control = "movement";
    this.joystick.setAttribute("aria-label", t("Virtual movement joystick"));
    this.knob.className = "mobile-joystick-knob";
    this.joystick.append(this.knob, joystickLabel);
    this.bindJoystick();

    const aimLabel = document.createElement("span");
    aimLabel.className = "mobile-control-label";
    aimLabel.textContent = t("AIM · HOLD / RELEASE");
    this.aim.type = "button";
    this.aim.className = "mobile-aim-fire";
    this.aim.dataset.control = "aim-fire";
    this.aim.setAttribute(
      "aria-label",
      t("Aim and charge cannon; release to fire"),
    );
    this.aimVector.className = "mobile-aim-vector";
    this.charge.max = 1;
    this.charge.className = "mobile-charge-ring";
    this.aim.append(this.charge, this.aimVector, aimLabel);
    this.bindAim();

    const utilities = document.createElement("div");
    utilities.className = "mobile-utility-row";
    utilities.append(
      this.action(t("Sail −"), "sail-down", () => this.input.setMobileSail(-1)),
      this.action(t("Sail +"), "sail-up", () => this.input.setMobileSail(1)),
      this.action(t("Std"), "ammo-standard", () =>
        this.input.setMobileAmmo("STANDARD"),
      ),
      this.action(t("Blast"), "ammo-explosive", () =>
        this.input.setMobileAmmo("EXPLOSIVE"),
      ),
      this.pressAction(t("Precision"), "precision", (held) =>
        this.input.setMobileSecondaryPressed(held),
      ),
      this.action(t("Zoom −"), "zoom-out", () => this.callbacks.zoom(-1)),
      this.action(t("Zoom +"), "zoom-in", () => this.callbacks.zoom(1)),
      this.recovery,
    );
    this.recovery.hidden = true;

    this.element.append(this.joystick, this.aim, utilities);
  }

  private action(label: string, control: string, action: () => void) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.dataset.control = control;
    button.addEventListener("click", (event) => {
      if (this.blocked || this.paused) return;
      event.stopPropagation();
      this.vibrate(8);
      action();
    });
    return button;
  }

  private pressAction(
    label: string,
    control: string,
    action: (held: boolean) => void,
  ) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.dataset.control = control;
    const release = () => {
      button.classList.remove("active");
      action(false);
    };
    button.addEventListener("pointerdown", (event) => {
      if (this.blocked || this.paused) return;
      event.preventDefault();
      event.stopPropagation();
      button.setPointerCapture(event.pointerId);
      button.classList.add("active");
      action(true);
      this.vibrate(8);
    });
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
    return button;
  }

  private recoveryButton() {
    const button = this.pressAction(t("Recover"), "recovery", (held) => {
      this.input.setMobileRecoveryHeld(held);
      if (held) {
        this.recoveryStartedAt = performance.now();
        this.recoveryTimer = window.setInterval(() => {
          this.recoveryProgress.value = Math.min(
            1,
            (performance.now() - this.recoveryStartedAt) / 2000,
          );
        }, 50);
      } else {
        if (this.recoveryTimer) window.clearInterval(this.recoveryTimer);
        this.recoveryTimer = undefined;
        this.recoveryProgress.value = 0;
      }
    });
    this.recoveryProgress.max = 1;
    this.recoveryProgress.value = 0;
    this.recoveryProgress.className = "mobile-recovery-progress";
    button.append(this.recoveryProgress);
    return button;
  }

  private bindJoystick() {
    this.joystick.addEventListener("pointerdown", (event) => {
      if (this.blocked || this.paused || this.joystickPointer !== undefined)
        return;
      event.preventDefault();
      event.stopPropagation();
      this.joystickPointer = event.pointerId;
      this.joystick.setPointerCapture(event.pointerId);
      this.updateJoystick(event);
      this.vibrate(6);
    });
    this.joystick.addEventListener("pointermove", (event) => {
      if (event.pointerId === this.joystickPointer) {
        event.preventDefault();
        this.updateJoystick(event);
      }
    });
    const release = (event: PointerEvent) => {
      if (event.pointerId !== this.joystickPointer) return;
      this.joystickPointer = undefined;
      this.knob.style.transform = "translate(-50%, -50%)";
      this.input.setMobileMovement(0, 0);
    };
    this.joystick.addEventListener("pointerup", release);
    this.joystick.addEventListener("pointercancel", release);
    this.joystick.addEventListener("lostpointercapture", release);
  }

  private updateJoystick(event: PointerEvent) {
    const rect = this.joystick.getBoundingClientRect();
    const radius = Math.min(rect.width, rect.height) * 0.34;
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    const distance = Math.hypot(dx, dy);
    const scale = distance > radius ? radius / distance : 1;
    const x = dx * scale;
    const y = dy * scale;
    this.knob.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`;
    const dead = radius * 0.22;
    const steering = Math.abs(x) < dead ? 0 : x > 0 ? 1 : -1;
    const throttle = Math.abs(y) < dead ? 0 : y < 0 ? 1 : -1;
    if (steering || throttle) this.joystick.classList.add("used");
    this.input.setMobileMovement(throttle, steering);
  }

  private bindAim() {
    this.aim.addEventListener("pointerdown", (event) => {
      if (this.blocked || this.paused || this.aimPointer !== undefined) return;
      event.preventDefault();
      event.stopPropagation();
      this.aimPointer = event.pointerId;
      this.aim.setPointerCapture(event.pointerId);
      this.input.setMobilePrimaryPressed(true);
      this.updateAim(event);
      this.vibrate(10);
    });
    this.aim.addEventListener("pointermove", (event) => {
      if (event.pointerId === this.aimPointer) {
        event.preventDefault();
        this.updateAim(event);
      }
    });
    const release = (event: PointerEvent) => {
      if (event.pointerId !== this.aimPointer) return;
      this.aimPointer = undefined;
      this.input.setMobilePrimaryPressed(event.type === "pointerup");
      this.aimVector.style.transform = "translate(-50%, -50%)";
    };
    this.aim.addEventListener("pointerup", release);
    this.aim.addEventListener("pointercancel", () => this.cancelAim());
    this.aim.addEventListener("lostpointercapture", () => {
      if (this.aimPointer !== undefined) this.cancelAim();
    });
  }

  private updateAim(event: PointerEvent) {
    const rect = this.aim.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    const distance = Math.max(1, Math.hypot(dx, dy));
    const x = (dx / distance) * Math.min(distance, rect.width * 0.36);
    const y = (dy / distance) * Math.min(distance, rect.height * 0.36);
    this.aimVector.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`;
    const sensitivity = this.settings.aimSensitivity;
    if (distance > rect.width * 0.12) this.aim.classList.add("used");
    const nx = (dx / distance) * sensitivity;
    const ny = (dy / distance) * sensitivity;
    const canvas = this.canvas.getBoundingClientRect();
    this.input.setMobileAim(
      canvas.left +
        canvas.width * (0.5 + Math.max(-0.48, Math.min(0.48, nx * 0.55))),
      canvas.top +
        canvas.height * (0.5 + Math.max(-0.48, Math.min(0.48, ny * 0.55))),
    );
  }

  private cancelAim() {
    this.aimPointer = undefined;
    this.input.cancelMobilePrimary();
    this.aimVector.style.transform = "translate(-50%, -50%)";
  }

  private cancelAll() {
    this.joystickPointer = undefined;
    this.cancelAim();
    this.input.clearMobileState();
    this.knob.style.transform = "translate(-50%, -50%)";
    this.recoveryProgress.value = 0;
    if (this.recoveryTimer) window.clearInterval(this.recoveryTimer);
    this.recoveryTimer = undefined;
  }

  private applySettings() {
    this.element.style.setProperty(
      "--mobile-ui-scale",
      String(this.settings.uiScale),
    );
    this.element.style.setProperty(
      "--mobile-control-opacity",
      String(this.settings.opacity),
    );
    this.element.classList.toggle(
      "left-handed",
      this.settings.layout === "LEFT_HANDED",
    );
  }

  private vibrate(duration: number) {
    if (this.settings.hapticsEnabled) navigator.vibrate?.(duration);
  }
}
