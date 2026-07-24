import type { PlayerState, PowerupKind, WorldState } from "@game/protocol";
import {
  DEFAULT_MOBILE_CONTROLS,
  type LocalPlayerProfile,
} from "../../profile/PlayerProfile";
import { t } from "../../i18n";
import { PowerupTray } from "../PowerupTray";

export interface MobileGameHudCallbacks {
  fullscreen: () => void;
  pause: () => void;
  resume: () => void;
  leave: () => void;
  changed: () => void;
}

export class MobileGameHud {
  readonly element = document.createElement("section");
  private readonly health = document.createElement("progress");
  private readonly sail = document.createElement("span");
  private readonly wind = document.createElement("span");
  private readonly status = document.createElement("span");
  private readonly ammo = document.createElement("span");
  private readonly menu = document.createElement("aside");
  private readonly powerups = new PowerupTray("mobile-powerup-tray");
  private readonly profile: LocalPlayerProfile;
  private readonly callbacks: MobileGameHudCallbacks;
  private lastUpdate = -Infinity;

  constructor(
    profile: LocalPlayerProfile,
    roomCode: string,
    callbacks: MobileGameHudCallbacks,
  ) {
    this.profile = profile;
    this.callbacks = callbacks;
    this.element.className = "mobile-game-hud";
    this.element.dataset.mobileHud = "true";
    this.build(roomCode);
  }

  update(
    player: PlayerState,
    aimState: string,
    aiming: boolean,
    reloading: boolean,
    border: boolean,
    state: WorldState,
  ) {
    const now = performance.now();
    if (now - this.lastUpdate < 50) return;
    this.lastUpdate = now;
    this.health.value = player.health;
    const healthRatio = player.health / Math.max(1, player.maxHealth);
    this.health.classList.toggle("health-warning", healthRatio <= 0.55);
    this.health.classList.toggle("health-critical", healthRatio <= 0.28);
    write(this.sail, t(player.targetSailState || player.sailState || "FURLED"));
    const relativeWind = Math.cos(
      Math.atan2(state.wind.directionX, state.wind.directionZ) -
        player.rotationY,
    );
    const windState =
      relativeWind > 0.65
        ? "GOOD WIND"
        : relativeWind < -0.65
          ? "HEADWIND"
          : "CROSSWIND";
    this.wind.dataset.windState = windState;
    write(this.wind, t(windState));
    write(this.ammo, t(player.ammoId));
    const status = reloading
      ? t("RELOADING")
      : border
        ? `⚠ ${t("BORDER")}`
        : aiming && aimState !== "VALID"
          ? t(aimState)
          : "";
    write(this.status, status);
    this.status.dataset.state = aimState;
    this.status.classList.toggle("hidden", !status);
    this.powerups.update(now);
  }

  showPowerup(kind: PowerupKind, durationSeconds: number) {
    this.powerups.show(kind, durationSeconds);
  }

  setMessage(message: string) {
    write(this.status, t(message));
    this.status.classList.remove("hidden");
  }

  closeMenu() {
    this.menu.hidden = true;
    this.callbacks.resume();
  }

  dispose() {
    this.element.remove();
  }

  private build(roomCode: string) {
    this.health.max = 100;
    this.health.className = "mobile-health";
    this.sail.className = "mobile-sail";
    this.wind.className = "mobile-wind";
    const topLeft = document.createElement("div");
    topLeft.className = "mobile-hud-top-left";
    const hull = document.createElement("span");
    hull.textContent = t("HULL");
    hull.className = "mobile-hud-label";
    topLeft.append(hull, this.health, this.sail, this.wind);

    this.status.className = "mobile-hud-status";
    this.status.dataset.mobileStatus = "true";
    this.status.classList.add("hidden");

    const topRight = document.createElement("div");
    topRight.className = "mobile-hud-top-right";
    this.ammo.className = "mobile-ammo";
    const pause = document.createElement("button");
    pause.type = "button";
    pause.textContent = t("Menu");
    pause.dataset.mobileMenu = "open";
    pause.setAttribute("aria-label", t("Open match menu"));
    pause.onclick = () => this.openMenu();
    topRight.append(this.ammo, pause);
    this.element.append(topLeft, this.status, topRight, this.powerups.element);

    this.menu.className = "mobile-menu-sheet";
    this.menu.dataset.mobileMenu = "true";
    this.menu.hidden = true;
    this.menu.append(
      this.menuHeading(),
      this.settings(),
      this.menuActions(roomCode),
    );
    this.element.append(this.menu);
  }

  private menuHeading() {
    const header = document.createElement("header");
    const title = document.createElement("strong");
    title.textContent = t("Captain’s menu");
    const copy = document.createElement("small");
    copy.textContent = t("The arena keeps sailing while this menu is open.");
    const close = button(t("Resume"), () => this.closeMenu());
    close.className = "primary-action";
    header.append(title, copy, close);
    return header;
  }

  private settings() {
    const group = document.createElement("div");
    group.className = "mobile-menu-settings";
    const layout = document.createElement("select");
    layout.innerHTML = `<option value="STANDARD">${t("Standard controls")}</option><option value="LEFT_HANDED">${t("Left-handed controls")}</option>`;
    layout.value = this.profile.mobileControls.layout;
    layout.onchange = () => {
      this.profile.mobileControls.layout =
        layout.value === "LEFT_HANDED" ? "LEFT_HANDED" : "STANDARD";
      this.callbacks.changed();
    };
    group.append(field(t("Control layout"), layout));
    group.append(
      rangeField(
        t("Control scale"),
        this.profile.mobileControls.uiScale,
        0.85,
        1.25,
        0.05,
        (value) => {
          this.profile.mobileControls.uiScale = value;
          this.callbacks.changed();
        },
      ),
      rangeField(
        t("Control opacity"),
        this.profile.mobileControls.opacity,
        0.45,
        1,
        0.05,
        (value) => {
          this.profile.mobileControls.opacity = value;
          this.callbacks.changed();
        },
      ),
      rangeField(
        t("Aim sensitivity"),
        this.profile.mobileControls.aimSensitivity,
        0.5,
        1.5,
        0.05,
        (value) => {
          this.profile.mobileControls.aimSensitivity = value;
          this.callbacks.changed();
        },
      ),
      checkboxField(
        t("Haptics"),
        this.profile.mobileControls.hapticsEnabled,
        (value) => {
          this.profile.mobileControls.hapticsEnabled = value;
          this.callbacks.changed();
        },
      ),
      checkboxField(
        t("Reduced motion"),
        this.profile.accessibilitySettings.reducedMotion,
        (value) => {
          this.profile.accessibilitySettings.reducedMotion = value;
          this.callbacks.changed();
        },
      ),
      checkboxField(
        t("High contrast"),
        this.profile.accessibilitySettings.highContrast,
        (value) => {
          this.profile.accessibilitySettings.highContrast = value;
          this.callbacks.changed();
        },
      ),
    );
    const reset = button(t("Reset mobile controls"), () => {
      Object.assign(this.profile.mobileControls, DEFAULT_MOBILE_CONTROLS);
      this.callbacks.changed();
    });
    reset.className = "quiet-action";
    group.append(reset);
    return group;
  }

  private menuActions(roomCode: string) {
    const actions = document.createElement("div");
    actions.className = "mobile-menu-actions";
    const fullscreen = button(
      t("Retry fullscreen / landscape"),
      this.callbacks.fullscreen,
    );
    fullscreen.dataset.mobileMenu = "fullscreen";
    const copy = button(t("Copy invite link"), () => {
      void navigator.clipboard
        ?.writeText(`${location.origin}/?room=${roomCode}`)
        .then(() => this.setMessage(t("Invite copied")))
        .catch(() => this.setMessage(t("Copy unavailable")));
    });
    const leave = button(t("Leave arena"), this.callbacks.leave);
    leave.className = "danger";
    actions.append(fullscreen, copy, leave);
    return actions;
  }

  private openMenu() {
    this.menu.hidden = false;
    this.callbacks.pause();
  }
}

function write(element: HTMLElement, value: string) {
  if (element.textContent !== value) element.textContent = value;
}

function button(label: string, action: () => void) {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = label;
  element.onclick = action;
  return element;
}

function field(label: string, control: HTMLElement) {
  const wrapper = document.createElement("label");
  wrapper.className = "mobile-menu-field";
  const caption = document.createElement("span");
  caption.textContent = label;
  wrapper.append(caption, control);
  return wrapper;
}

function rangeField(
  label: string,
  value: number,
  min: number,
  max: number,
  step: number,
  change: (value: number) => void,
) {
  const input = document.createElement("input");
  input.type = "range";
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  input.oninput = () => change(Number(input.value));
  return field(label, input);
}

function checkboxField(
  label: string,
  checked: boolean,
  change: (value: boolean) => void,
) {
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = checked;
  input.onchange = () => change(input.checked);
  return field(label, input);
}
