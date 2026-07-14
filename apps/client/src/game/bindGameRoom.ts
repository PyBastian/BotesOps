import { Callbacks, type Room } from "@colyseus/sdk";
import type { PublicGameConfig } from "@game/config/public";
import {
  NAVAL_SERVER_MESSAGE,
  SERVER_MESSAGE,
  validateBoatLandImpact,
  type LatencyReplyMessage,
  type ShotAcceptedMessage,
  type WorldState,
} from "@game/protocol";
import type { BoatInputManager } from "../input/naval/BoatInputManager";
import type { NetworkDiagnostics } from "../network/NetworkDiagnostics";
import type { BoatPrediction } from "../prediction/BoatPrediction";
import type { ConnectionOverlay } from "../ui/ConnectionOverlay";
import type { GameHud } from "../ui/GameHud";
import type { WorldRenderer } from "../rendering/WorldRenderer";
import type { WeaponTriggerController } from "../input/naval/WeaponTriggerController";

export interface GameRoomBindingContext {
  room: Room<WorldState>;
  input: BoatInputManager;
  weapon: WeaponTriggerController;
  renderer: WorldRenderer;
  prediction: BoatPrediction;
  hud: GameHud;
  overlay: ConnectionOverlay;
  diagnostics: NetworkDiagnostics;
  disposers: (() => void)[];
  publicConfig?: PublicGameConfig;
  reducedMotion: boolean;
  playSpatial: (id: string, x: number, z: number) => void;
  recordWaterImpact: () => void;
  recordIslandImpact: () => void;
  recordTargetHit: () => void;
}

export function bindGameRoom(context: GameRoomBindingContext) {
  const {
    room,
    input,
    weapon,
    renderer,
    prediction,
    hud,
    overlay,
    diagnostics,
    disposers,
    publicConfig,
    reducedMotion,
    playSpatial,
    recordWaterImpact,
    recordIslandImpact,
    recordTargetHit,
  } = context;
  const cb = Callbacks.get(room);
  const drop = () => {
      input.enabled = false;
      weapon.cancel();
      renderer.entities.setLocalCharge(0, "HIDDEN");
      overlay.show("Connection interrupted — reconnecting…");
    },
    reconnect = () => {
      input.enabled = true;
      overlay.hide();
      const player = room.state.players.get(room.sessionId);
      if (player) prediction.reset(player);
    };
  room.onDrop(drop);
  room.onReconnect(reconnect);
  disposers.push(
    cb.onAdd("players", (player, id) => {
      renderer.entities.add(id, player);
      renderer.entities.update(id, player);
      if (id === room.sessionId) prediction.reset(player);
      hud.setCount(room.state.players.size);
      disposers.push(
        cb.onChange(player, () => {
          renderer.entities.update(id, player);
          if (id === room.sessionId) prediction.reconcile(player, room.state);
        }),
      );
    }),
    cb.onRemove("players", (_player, id) => {
      renderer.entities.remove(id);
      hud.setCount(room.state.players.size);
    }),
    cb.onAdd("projectiles", (projectile, id) => {
      renderer.entities.addProjectile(id, projectile);
      disposers.push(
        cb.onChange(projectile, () =>
          renderer.entities.updateProjectile(id, projectile),
        ),
      );
    }),
    cb.onRemove("projectiles", (_projectile, id) =>
      renderer.entities.removeProjectile(id),
    ),
    cb.onAdd("targets", (target, id) => {
      renderer.entities.addTarget(id, target);
      disposers.push(
        cb.onChange(target, () => renderer.entities.updateTarget(id, target)),
      );
    }),
    cb.onRemove("targets", (_target, id) => renderer.entities.removeTarget(id)),
    room.onMessage(
      NAVAL_SERVER_MESSAGE.SHOT_ACCEPTED,
      (event: ShotAcceptedMessage) => {
        renderer.entities.fire(event.ownerSessionId);
        const firingBoat = room.state.players.get(event.ownerSessionId);
        playSpatial(
          "cannon-support",
          firingBoat?.x ?? event.originX,
          firingBoat?.z ?? event.originZ,
        );
        if (
          event.ownerSessionId === room.sessionId &&
          event.clientShotSequence === weapon.shotSequence
        ) {
          const boat = room.state.players.get(room.sessionId);
          if (boat) weapon.accepted(boat.ammoId as "STANDARD" | "EXPLOSIVE");
          renderer.camera.kick(
            publicConfig?.combat.cameraKick ?? 1.2,
            publicConfig?.combat.shakeStrength ?? 0.22,
          );
          if (!reducedMotion && "vibrate" in navigator) navigator.vibrate?.(24);
        }
      },
    ),
    room.onMessage(NAVAL_SERVER_MESSAGE.SHOT_REJECTED, () => {}),
    room.onMessage(
      NAVAL_SERVER_MESSAGE.WATER_IMPACT,
      (event: { x: number; y: number; z: number }) => {
        renderer.impact(event.x, event.y, event.z, 0xb9f7ff);
        recordWaterImpact();
        playSpatial("water-impact", event.x, event.z);
      },
    ),
    room.onMessage(
      NAVAL_SERVER_MESSAGE.LAND_IMPACT,
      (event: { x: number; y: number; z: number }) => {
        renderer.impact(event.x, event.y, event.z, 0x8b6846);
        recordIslandImpact();
        playSpatial("rock-impact", event.x, event.z);
      },
    ),
    room.onMessage(NAVAL_SERVER_MESSAGE.BOAT_LAND_IMPACT, (raw: unknown) => {
      const event = validateBoatLandImpact(raw);
      if (!event) return;
      renderer.impact(event.x, event.y, event.z, 0x8b6846);
      playSpatial("rock-impact", event.x, event.z);
      if (event.boatId !== room.sessionId) return;
      const multiplier = publicConfig?.collisions.cameraShakeMultiplier ?? 0.12;
      const shake = Math.min(0.45, event.impactSpeed * multiplier);
      if (!reducedMotion) renderer.camera.kick(shake, shake);
      if (event.damage > 0) hud.flashDamage();
    }),
    room.onMessage(
      NAVAL_SERVER_MESSAGE.TARGET_HIT,
      (event: { x: number; y: number; z: number }) => {
        recordTargetHit();
        renderer.impact(event.x, event.y, event.z, 0xffc15a);
      },
    ),
    room.onMessage(
      NAVAL_SERVER_MESSAGE.EXPLOSION,
      (event: { x: number; y: number; z: number }) => {
        renderer.impact(event.x, event.y, event.z, 0xff6b22);
        playSpatial("explosive-hit", event.x, event.z);
      },
    ),
    room.onMessage(
      NAVAL_SERVER_MESSAGE.BOAT_DAMAGED,
      (event: { boatId: string }) => {
        const boat = room.state.players.get(event.boatId);
        if (!boat) return;
        renderer.impact(boat.x, boat.y + 0.7, boat.z, 0xe0a06b);
        playSpatial("wood-impact", boat.x, boat.z);
      },
    ),
    room.onMessage(
      NAVAL_SERVER_MESSAGE.BOAT_DESTROYED,
      (event: { boatId: string }) => {
        const boat = room.state.players.get(event.boatId);
        if (!boat) return;
        renderer.impact(boat.x, boat.y + 0.9, boat.z, 0xff6b22);
        playSpatial("explosive-hit", boat.x, boat.z);
      },
    ),
    room.onMessage(SERVER_MESSAGE.LATENCY_REPLY, (event: LatencyReplyMessage) =>
      diagnostics.receive(event.nonce),
    ),
    () => room.onDrop.remove(drop),
    () => room.onReconnect.remove(reconnect),
  );
}
