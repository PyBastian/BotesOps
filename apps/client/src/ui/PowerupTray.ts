import type { PowerupKind } from "@game/protocol";
import { t } from "../i18n";

const POWERUP_COPY: Record<
  PowerupKind,
  { label: string; effect: string; icon: string }
> = {
  SPEED: {
    label: "SPEED BOOST",
    effect: "×1.5 SAILING SPEED",
    icon: '<path d="M13 2 4 14h7l-1 8 9-13h-7z"/>',
  },
  FIRE_RATE: {
    label: "RAPID FIRE",
    effect: "×2 FIRE RATE",
    icon: '<circle cx="6" cy="12" r="2.2"/><circle cx="13" cy="7" r="2.2"/><circle cx="16" cy="16" r="2.2"/><path d="m8 11 3-2m3 1 1 3"/>',
  },
  DAMAGE: {
    label: "DOUBLE DAMAGE",
    effect: "×1.8 CANNON DAMAGE",
    icon: '<path d="m12 2 2.2 5.2L20 6l-2.8 4.8L22 14l-5.8 1.1.8 5.9-5-3-5 3 .8-5.9L2 14l4.8-3.2L4 6l5.8 1.2z"/>',
  },
  HEALTH: {
    label: "HEALTH BOOST",
    effect: "+35 HULL · INSTANT",
    icon: '<path d="M12 21S4 16.7 4 10.2C4 5.8 9.2 4 12 7.4 14.8 4 20 5.8 20 10.2 20 16.7 12 21 12 21Z"/><path d="M12 8.5v7m-3.5-3.5h7"/>',
  },
  MAX_AMMO: {
    label: "MAX AMMO",
    effect: "CANNON READY · INSTANT",
    icon: '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><circle cx="12" cy="16" r="3"/><path d="M5 21h14"/>',
  },
  INSTA_KILL: {
    label: "INSTA-KILL",
    effect: "LETHAL CANNON SHOTS",
    icon: '<path d="M5 10a7 7 0 1 1 14 0c0 3-1.5 4.5-3.5 5.7V20h-7v-4.3C6.5 14.5 5 13 5 10Z"/><circle cx="9" cy="10" r="1.3"/><circle cx="15" cy="10" r="1.3"/><path d="m10 16 2-2 2 2"/>',
  },
};

interface ActivePowerup {
  element: HTMLElement;
  meter: HTMLProgressElement;
  timer: HTMLElement;
  startedAt: number;
  expiresAt: number;
  timed: boolean;
}

export class PowerupTray {
  readonly element = document.createElement("section");
  private readonly active = new Map<PowerupKind, ActivePowerup>();

  constructor(extraClass = "") {
    this.element.className = `powerup-tray ${extraClass}`.trim();
    this.element.setAttribute("aria-live", "polite");
    this.element.setAttribute("aria-label", t("Active power-ups"));
  }

  show(kind: PowerupKind, durationSeconds: number) {
    const now = performance.now();
    const timed = durationSeconds > 0;
    const durationMs = timed ? durationSeconds * 1000 : 2400;
    const previous = this.active.get(kind);
    previous?.element.remove();

    const copy = POWERUP_COPY[kind];
    const card = document.createElement("article");
    card.className = "powerup-card";
    card.dataset.kind = kind;
    card.toggleAttribute("data-instant", !timed);
    card.setAttribute("aria-label", `${t(copy.label)}: ${t(copy.effect)}`);

    const icon = document.createElement("span");
    icon.className = "powerup-icon";
    icon.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${copy.icon}</svg>`;
    const text = document.createElement("span");
    text.className = "powerup-copy";
    const label = document.createElement("strong");
    label.textContent = t(copy.label);
    const effect = document.createElement("small");
    effect.textContent = t(copy.effect);
    text.append(label, effect);
    const timer = document.createElement("time");
    timer.className = "powerup-timer";
    timer.textContent = timed ? `${durationSeconds}s` : t("INSTANT");
    const meter = document.createElement("progress");
    meter.className = "powerup-meter";
    meter.max = 1;
    meter.value = 1;
    card.append(icon, text, timer, meter);
    this.element.append(card);
    this.active.set(kind, {
      element: card,
      meter,
      timer,
      startedAt: now,
      expiresAt: now + durationMs,
      timed,
    });
  }

  update(now = performance.now()) {
    for (const [kind, powerup] of this.active) {
      const remainingMs = Math.max(0, powerup.expiresAt - now);
      if (remainingMs <= 0) {
        powerup.element.remove();
        this.active.delete(kind);
        continue;
      }
      powerup.element.classList.toggle("expiring", remainingMs < 650);
      if (!powerup.timed) continue;
      powerup.timer.textContent = `${remainingPowerupSeconds(powerup.expiresAt, now)}s`;
      powerup.meter.value =
        remainingMs / (powerup.expiresAt - powerup.startedAt);
    }
  }
}

export function remainingPowerupSeconds(expiresAt: number, now: number) {
  return Math.max(0, Math.ceil((expiresAt - now) / 1000));
}
