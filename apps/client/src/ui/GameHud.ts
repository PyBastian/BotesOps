import type { PlayerState, PowerupKind, WorldState } from "@game/protocol";
import { t } from "../i18n";
import { PowerupTray } from "./PowerupTray";

export class GameHud {
  readonly element = document.createElement("header");
  readonly count = document.createElement("span");
  readonly status = document.createElement("span");
  private stats = document.createElement("span");
  private charge = document.createElement("progress");
  private health = document.createElement("progress");
  private lock = document.createElement("span");
  private playground = document.createElement("small");
  private wind = document.createElement("div");
  private windDetails = document.createElement("small");
  private sailState = document.createElement("strong");
  private sailDeployment = document.createElement("progress");
  private sailSegments = new Map<string, HTMLElement>();
  private propulsion = document.createElement("small");
  private feedback = document.createElement("span");
  private powerups = new PowerupTray();
  private previousSailState = "FURLED";
  private feedbackUntil = 0;
  private damageFlashUntil = 0;
  private lastUpdate = -Infinity;

  constructor(name: string, code: string, leave: () => void) {
    this.element.className = "hud dark-fantasy-hud";
    const brand = document.createElement("div");
    brand.className = "hud-brand";
    const identity = document.createElement("strong");
    identity.textContent = name;
    identity.className = "captain-name";
    const room = document.createElement("strong");
    room.textContent = code;
    room.className = "room-code";
    const title = document.createElement("span");
    title.textContent = t("TIDEFIRE · NAVAL ARENA");
    title.className = "hud-title";
    brand.append(title, identity, room);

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

    const telemetry = document.createElement("div");
    telemetry.className = "hud-telemetry";
    this.propulsion.className = "propulsion-readout";
    const recovery = document.createElement("small");
    recovery.textContent = t("R · recover");
    recovery.className = "recovery-hint";
    this.playground.className = "playground-stats";
    this.playground.textContent = t("Targets 0 · Water 0 · Islands 0");
    telemetry.append(
      this.stats,
      this.count,
      this.propulsion,
      recovery,
      this.playground,
    );

    const weapon = document.createElement("div");
    weapon.className = "hud-weapon";
    const chargeLabel = document.createElement("small");
    chargeLabel.textContent = t("CANNON CHARGE");
    const healthLabel = document.createElement("small");
    healthLabel.textContent = t("HULL");
    this.charge.max = 1;
    this.charge.className = "charge-meter";
    this.health.max = 100;
    this.health.className = "health-meter";
    weapon.append(healthLabel, this.health, chargeLabel, this.charge);

    this.lock.className = "aim-readout";
    this.feedback.className = "sail-feedback";
    const copy = button("Copy invite", () => {
      void navigator.clipboard
        .writeText(`${location.origin}/?room=${code}`)
        .then(() => (this.status.textContent = t("✓ Invite copied")))
        .catch(() => (this.status.textContent = t("Copy failed")));
    });
    const quit = button("Leave", leave);
    quit.className = "danger";
    this.status.textContent = t("● Connected");
    this.status.className = "connected";
    this.lock.textContent = t("Click sea to aim");
    this.playground.classList.toggle("hidden", !import.meta.env.DEV);
    const topLeft = region("hud-top-left", brand, copy, this.status, quit);
    const topCenter = region("hud-top-center", instrument);
    const bottomLeft = region("hud-bottom-left", sailing, telemetry);
    const bottomCenter = region("hud-bottom-center", weapon, this.lock);
    this.element.append(
      topLeft,
      topCenter,
      bottomLeft,
      bottomCenter,
      this.feedback,
      this.powerups.element,
    );
  }

  update(
    p: PlayerState,
    charge: number,
    aimState: string,
    reloading: boolean,
    turbulence: number,
    border: boolean,
    state: WorldState,
  ) {
    const now = performance.now();
    if (now - this.lastUpdate < 1000 / 30) return;
    this.lastUpdate = now;
    const sail = p.sailState || "FURLED";
    const target = p.targetSailState || sail;
    this.stats.textContent = `${p.linearSpeed.toFixed(1)} m/s · ${t(p.ammoId)} · K ${p.kills} / D ${p.deaths} · ${t("Sea")} ${Math.round(turbulence * 100)}%${border ? ` · ⚠ ${t("BORDER")}` : ""}`;
    this.health.value = p.health;
    const healthRatio = p.health / Math.max(1, p.maxHealth);
    this.health.classList.toggle("health-warning", healthRatio <= 0.55);
    this.health.classList.toggle("health-critical", healthRatio <= 0.28);
    this.charge.value = charge;
    this.sailState.textContent =
      sail === target ? t(sail) : `${t(sail)} → ${t(target)}`;
    this.sailDeployment.value = p.sailDeployment;
    this.sailSegments.forEach((segment, id) => {
      segment.classList.toggle("active", id === sail);
      segment.classList.toggle("target", id === target && id !== sail);
    });
    this.propulsion.textContent = `${t("ROW")} ${Math.abs(p.rowingForce).toFixed(1)} · ${t("SAIL")} ${Math.abs(p.sailingForce).toFixed(1)} · ${t("DRIFT")} ${Math.abs(p.crosswindForce).toFixed(1)}`;
    const windAngle =
      Math.atan2(state.wind.directionX, state.wind.directionZ) - p.rotationY;
    this.wind.style.transform = `rotate(${windAngle}rad)`;
    const alignment = Math.cos(windAngle);
    const angleLabel =
      alignment > 0.65
        ? "GOOD WIND"
        : alignment < -0.65
          ? "HEADWIND"
          : "CROSSWIND";
    this.wind.dataset.windState = angleLabel;
    this.windDetails.dataset.windState = angleLabel;
    this.windDetails.textContent = `${t(angleLabel)} · ${state.wind.speed.toFixed(1)} m/s · ${t("gust")} ×${state.wind.gustMultiplier.toFixed(2)} · ${Math.round((Math.max(0, p.sailingForce) / 7) * 100)}% ${t("drive")}`;
    this.lock.textContent = `${t(aimState)}${reloading ? ` · ${t("RELOADING")}` : ""} · ${t("Cannon")} ${Math.round((p.cannonPitch * 180) / Math.PI)}° · ${t("hold click to charge")}`;
    if (sail !== this.previousSailState) {
      this.feedback.textContent =
        sail === "FURLED"
          ? t("Sail furled")
          : sail === "HALF"
            ? t("Half sail")
            : t("Full sail");
      this.feedbackUntil = now + 1600;
      this.previousSailState = sail;
    }
    this.feedback.classList.toggle("visible", now < this.feedbackUntil);
    this.powerups.update(now);
    this.health.classList.toggle("damage-flash", now < this.damageFlashUntil);
  }

  setCount(n: number) {
    this.count.textContent = t(
      n === 1 ? "{count} captain" : "{count} captains",
      { count: n },
    );
  }
  setPlaygroundStats(targets: number, water: number, islands: number) {
    this.playground.textContent = t(
      "Targets {targets} · Water {water} · Islands {islands}",
      { targets, water, islands },
    );
  }
  flashDamage(durationMs = 260) {
    this.damageFlashUntil = performance.now() + durationMs;
  }
  showPowerup(kind: PowerupKind, durationSeconds: number) {
    this.powerups.show(kind, durationSeconds);
  }
}

function button(label: string, action: () => void) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = t(label);
  b.onclick = action;
  return b;
}

function region(className: string, ...children: HTMLElement[]) {
  const element = document.createElement("section");
  element.className = `hud-region ${className}`;
  element.append(...children);
  return element;
}
