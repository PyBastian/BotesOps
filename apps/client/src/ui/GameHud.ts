import type { PlayerState, WorldState } from "@game/protocol";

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
  private previousSailState = "FURLED";
  private feedbackUntil = 0;
  private damageFlashUntil = 0;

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
    title.textContent = "TIDEFIRE · NAVAL ARENA";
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
    sailLabel.textContent = "SAIL · Q / E";
    const row = document.createElement("div");
    row.className = "sail-segments";
    for (const id of ["FURLED", "HALF", "FULL"]) {
      const segment = document.createElement("span");
      segment.textContent = id;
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
    recovery.textContent = "R · recover";
    recovery.className = "recovery-hint";
    this.playground.className = "playground-stats";
    this.playground.textContent = "Targets 0 · Water 0 · Islands 0";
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
    chargeLabel.textContent = "CANNON CHARGE";
    const healthLabel = document.createElement("small");
    healthLabel.textContent = "HULL";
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
        .then(() => (this.status.textContent = "✓ Invite copied"))
        .catch(() => (this.status.textContent = "Copy failed"));
    });
    const quit = button("Leave", leave);
    quit.className = "danger";
    this.status.textContent = "● Connected";
    this.status.className = "connected";
    this.lock.textContent = "Click sea to aim";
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
    const sail = p.sailState || "FURLED";
    const target = p.targetSailState || sail;
    this.stats.textContent = `${p.linearSpeed.toFixed(1)} m/s · ${p.ammoId} · K ${p.kills} / D ${p.deaths} · Sea ${Math.round(turbulence * 100)}%${border ? " · ⚠ BORDER" : ""}`;
    this.health.value = p.health;
    this.charge.value = charge;
    this.sailState.textContent = sail === target ? sail : `${sail} → ${target}`;
    this.sailDeployment.value = p.sailDeployment;
    this.sailSegments.forEach((segment, id) => {
      segment.classList.toggle("active", id === sail);
      segment.classList.toggle("target", id === target && id !== sail);
    });
    this.propulsion.textContent = `ROW ${Math.abs(p.rowingForce).toFixed(1)} · SAIL ${Math.abs(p.sailingForce).toFixed(1)} · DRIFT ${Math.abs(p.crosswindForce).toFixed(1)}`;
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
    this.windDetails.textContent = `${angleLabel} · ${state.wind.speed.toFixed(1)} m/s · gust ×${state.wind.gustMultiplier.toFixed(2)} · ${Math.round((Math.max(0, p.sailingForce) / 7) * 100)}% drive`;
    this.lock.textContent = `${aimState}${reloading ? " · RELOADING" : ""} · Cannon ${Math.round((p.cannonPitch * 180) / Math.PI)}° · hold click to charge`;
    if (sail !== this.previousSailState) {
      this.feedback.textContent =
        sail === "FURLED"
          ? "Sail furled"
          : sail === "HALF"
            ? "Half sail"
            : "Full sail";
      this.feedbackUntil = performance.now() + 1600;
      this.previousSailState = sail;
    }
    this.feedback.classList.toggle(
      "visible",
      performance.now() < this.feedbackUntil,
    );
    this.health.classList.toggle(
      "damage-flash",
      performance.now() < this.damageFlashUntil,
    );
  }

  setCount(n: number) {
    this.count.textContent = `${n} captain${n === 1 ? "" : "s"}`;
  }
  setPlaygroundStats(targets: number, water: number, islands: number) {
    this.playground.textContent = `Targets ${targets} · Water ${water} · Islands ${islands}`;
  }
  flashDamage(durationMs = 260) {
    this.damageFlashUntil = performance.now() + durationMs;
  }
}

function button(label: string, action: () => void) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.onclick = action;
  return b;
}

function region(className: string, ...children: HTMLElement[]) {
  const element = document.createElement("section");
  element.className = `hud-region ${className}`;
  element.append(...children);
  return element;
}
