import {
  BASIC_CANNON,
  PROJECTILES,
  type AmmoId,
  type WeaponTriggerMode,
} from "@game/protocol";
import type { LocalControlState } from "./BoatInputManager";
export type TriggerAction = {
  type: "START" | "RELEASE" | "CANCEL";
  sequence: number;
};
export function triggerActions(
  mode: WeaponTriggerMode,
  input: Pick<LocalControlState, "primaryJustPressed" | "primaryJustReleased">,
  held: boolean,
  sequence: number,
): TriggerAction[] {
  const actions: TriggerAction[] = [];
  let nextHeld = held,
    nextSequence = sequence;
  if (input.primaryJustPressed && !held) {
    nextSequence = sequence + 1;
    actions.push({ type: "START", sequence: nextSequence });
    nextHeld = true;
    if (mode === "SEMI_AUTOMATIC") {
      actions.push({ type: "RELEASE", sequence: nextSequence });
      nextHeld = false;
    }
  }
  if (input.primaryJustReleased && nextHeld)
    actions.push({ type: "RELEASE", sequence: nextSequence });
  return actions;
}
export class WeaponTriggerController {
  private held = false;
  private sequence = 0;
  private startedAt = 0;
  private reloadUntil = 0;
  constructor(private send: (action: TriggerAction) => void) {}
  update(input: LocalControlState) {
    for (const action of triggerActions(
      BASIC_CANNON.triggerMode,
      input,
      this.held,
      this.sequence,
    )) {
      if (action.type === "START") {
        this.held = true;
        this.sequence = action.sequence;
        this.startedAt = performance.now();
      } else this.held = false;
      this.send(action);
    }
  }
  cancel() {
    if (this.held) {
      this.held = false;
      this.send({ type: "CANCEL", sequence: this.sequence });
    }
  }
  accepted(ammo: AmmoId) {
    this.reloadUntil =
      performance.now() + PROJECTILES[ammo].reloadSeconds * 1000;
  }
  rejected(sequence: number, penaltySeconds = 0) {
    if (sequence !== this.sequence) return;
    this.held = false;
    this.reloadUntil = Math.max(
      this.reloadUntil,
      performance.now() + penaltySeconds * 1000,
    );
  }
  get charge() {
    return this.held
      ? Math.min(
          1,
          (performance.now() - this.startedAt) /
            (BASIC_CANNON.maximumChargeSeconds * 1000),
        )
      : 0;
  }
  get reloading() {
    return performance.now() < this.reloadUntil;
  }
  get charging() {
    return this.held;
  }
  get shotSequence() {
    return this.sequence;
  }
}
