import type { PlayerState, PowerupKind, WorldState } from "@game/protocol";
import { t } from "../i18n";
import { PowerupTray } from "./PowerupTray";

export class GameHud {
  readonly element = document.createElement("header");
  private readonly charge = document.createElement("progress");
  private readonly health = document.createElement("progress");
  private readonly ammo = document.createElement("strong");
  private readonly aimStatus = document.createElement("span");
  private readonly wind = document.createElement("div");
  private readonly windDetails = document.createElement("small");
  private readonly sailState = document.createElement("strong");
  private readonly sailDeployment = document.createElement("progress");
  private readonly sailSegments = new Map<string, HTMLElement>();
  private readonly feedback = document.createElement("span");
  private readonly powerups = new PowerupTray();
  private readonly menu = document.createElement("aside");
  private readonly menuStatus = document.createElement("small");
  private previousSailState = "FURLED";
  private feedbackUntil = 0;
  private damageFlashUntil = 0;
  private lastUpdate = -Infinity;

  constructor(name: string, code: string, leave: () => void) {
    this.element.className = "hud dark-fantasy-hud";

    const instrument = document.createElement("div");
    instrument.className = "wind-instrument";
    const compass = document.createElement("div");
    compass.className = "wind-compass";
    this.wind.className = "wind-arrow";
    compass.append(this.wind);
    this.windDetails.className = "wind-details";
    instrument.append(compass, this.windDetails);

    const sailing = document.createElement("div");
    sailing.className = "sail-control";
    const sailLabel = document.createElement("small");
    sailLabel.textContent = t("SAIL · Q / E");
    const row = document.createElement("div");
    row.className = "sail-segments";
    for (const id of ["FURLED", "HALF", "FULL"]) {
      const segment = document.createElement("span");
      segment.textContent = t(id);
      segment.dataset.state = id;
      this.sailSegments.set(id, segment);
      row.append(segment);
    }
    this.sailState.className = "sail-state-label";
    this.sailDeployment.max = 1;
    this.sailDeployment.className = "sail-deployment";
    sailing.append(sailLabel, row, this.sailState, this.sailDeployment);

    const weapon = document.createElement("div");
    weapon.className = "hud-weapon";
    const healthLabel = document.createElement("small");
    healthLabel.textContent = t("HULL");
    const chargeLabel = document.createElement("small");
    chargeLabel.textContent = t("CANNON");
    this.health.max = 100;
    this.health.className = "health-meter";
    this.charge.max = 1;
    this.charge.className = "charge-meter";
    this.ammo.className = "hud-ammo";
    weapon.append(
      healthLabel,
      this.health,
      chargeLabel,
      this.charge,
      this.ammo,
    );

    this.aimStatus.className = "aim-readout hidden";
    this.feedback.className = "sail-feedback";
    const openMenu = button("Menu", () => (this.menu.hidden = false));
    openMenu.className = "hud-menu-button";
    openMenu.dataset.action = "game-menu";
    this.buildMenu(name, code, leave);
    this.element.append(
      region("hud-top-left", openMenu),
      region("hud-top-center", instrument),
      region("hud-bottom-left", sailing),
      region("hud-bottom-center", weapon, this.aimStatus),
      this.feedback,
      this.powerups.element,
      this.menu,
    );
  }

  update(
    player: PlayerState,
    charge: number,
    aimState: string,
    aiming: boolean,
    reloading: boolean,
    border: boolean,
    state: WorldState,
  ) {
    const now = performance.now();
    if (now - this.lastUpdate < 1000 / 30) return;
    this.lastUpdate = now;
    const sail = player.sailState || "FURLED";
    const target = player.targetSailState || sail;
    this.health.max = player.maxHealth;
    this.health.value = player.health;
    const healthRatio = player.health / Math.max(1, player.maxHealth);
    this.health.classList.toggle("health-warning", healthRatio <= 0.55);
    this.health.classList.toggle("health-critical", healthRatio <= 0.28);
    this.health.classList.toggle("damage-flash", now < this.damageFlashUntil);
    this.charge.value = charge;
    write(this.ammo, t(player.ammoId));
    write(
      this.sailState,
      sail === target ? t(sail) : `${t(sail)} → ${t(target)}`,
    );
    this.sailDeployment.value = player.sailDeployment;
    this.sailSegments.forEach((segment, id) => {
      segment.classList.toggle("active", id === sail);
      segment.classList.toggle("target", id === target && id !== sail);
    });
    const windAngle =
      Math.atan2(state.wind.directionX, state.wind.directionZ) -
      player.rotationY;
    const rotation = `rotate(${windAngle.toFixed(3)}rad)`;
    if (this.wind.style.transform !== rotation)
      this.wind.style.transform = rotation;
    const alignment = Math.cos(windAngle);
    const windState =
      alignment > 0.65
        ? "GOOD WIND"
        : alignment < -0.65
          ? "HEADWIND"
          : "CROSSWIND";
    this.wind.dataset.windState = windState;
    this.windDetails.dataset.windState = windState;
    write(this.windDetails, t(windState));

    const status = reloading
      ? t("RELOADING")
      : border
        ? `⚠ ${t("BORDER")}`
        : aiming && aimState !== "VALID"
          ? t(aimState)
          : "";
    write(this.aimStatus, status);
    this.aimStatus.classList.toggle("hidden", !status);
    if (sail !== this.previousSailState) {
      write(
        this.feedback,
        sail === "FURLED"
          ? t("Sail furled")
          : sail === "HALF"
            ? t("Half sail")
            : t("Full sail"),
      );
      this.feedbackUntil = now + 1600;
      this.previousSailState = sail;
    }
    this.feedback.classList.toggle("visible", now < this.feedbackUntil);
    this.powerups.update(now);
  }

  setCount(count: number) {
    this.element.dataset.playerCount = String(count);
  }

  setPlaygroundStats(targets: number, water: number, islands: number) {
    if (!import.meta.env.DEV) return;
    this.element.dataset.impactStats = `${targets}/${water}/${islands}`;
  }

  flashDamage(durationMs = 260) {
    this.damageFlashUntil = performance.now() + durationMs;
  }

  showPowerup(kind: PowerupKind, durationSeconds: number) {
    this.powerups.show(kind, durationSeconds);
  }

  showFeedback(message: string, durationMs = 1600) {
    write(this.feedback, message);
    this.feedbackUntil = performance.now() + durationMs;
    this.feedback.classList.add("visible");
  }

  private buildMenu(name: string, code: string, leave: () => void) {
    this.menu.className = "game-menu-sheet";
    this.menu.hidden = true;
    const heading = document.createElement("strong");
    heading.textContent = t("Captain’s menu");
    const identity = document.createElement("span");
    identity.textContent = `${name} · ${code}`;
    this.menuStatus.textContent = t(
      "The arena keeps sailing while this menu is open.",
    );
    const resume = button("Resume", () => (this.menu.hidden = true));
    resume.className = "primary-action";
    const copy = button("Copy invite link", () => {
      void navigator.clipboard
        ?.writeText(`${location.origin}/?room=${code}`)
        .then(() => write(this.menuStatus, t("Invite copied")))
        .catch(() => write(this.menuStatus, t("Copy unavailable")));
    });
    const quit = button("Leave arena", leave);
    quit.className = "danger";
    quit.dataset.action = "leave-arena";
    this.menu.append(heading, identity, this.menuStatus, resume, copy, quit);
  }
}

function write(element: HTMLElement, value: string) {
  if (element.textContent !== value) element.textContent = value;
}

function button(label: string, action: () => void) {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = t(label);
  element.onclick = action;
  return element;
}

function region(className: string, ...children: HTMLElement[]) {
  const element = document.createElement("section");
  element.className = `hud-region ${className}`;
  element.append(...children);
  return element;
}
