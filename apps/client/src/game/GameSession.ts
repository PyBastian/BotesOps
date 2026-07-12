import { Callbacks, type Room } from "@colyseus/sdk";
import type { PublicGameConfig } from "@game/config/public";
import {
  CLIENT_INPUT_RATE,
  AIM_NETWORK_RATE,
  BASIC_CANNON,
  CLIENT_MESSAGE,
  NAVAL_CLIENT_MESSAGE,
  NAVAL_SERVER_MESSAGE,
  SERVER_MESSAGE,
  type BoatInputMessage,
  type LatencyReplyMessage,
  type WorldState,
  createOceanConfig,
  type ShotAcceptedMessage,
  validateBoatLandImpact,
} from "@game/protocol";
import { WorldRenderer } from "../rendering/WorldRenderer";
import { BoatInputManager } from "../input/naval/BoatInputManager";
import { BoatPrediction } from "../prediction/BoatPrediction";
import { GameLoop } from "./GameLoop";
import { GameHud } from "../ui/GameHud";
import { ConnectionOverlay } from "../ui/ConnectionOverlay";
import { LoadingOverlay } from "../ui/LoadingOverlay";
import { AudioManager } from "../assets/AudioManager";
import { DebugPanel } from "../ui/DebugPanel";
import { PerformanceOverlay } from "../ui/PerformanceOverlay";
import { NetworkDiagnostics } from "../network/NetworkDiagnostics";
import { getPointerWorldAim, type AimPoint } from "../input/PointerProjector";
import {
  DEFAULT_MINIMAP_SETTINGS,
  type LocalPlayerProfile,
} from "../profile/PlayerProfile";
import { MinimapView } from "../minimap/MinimapView";
import {
  WeaponTriggerController,
  type TriggerAction,
} from "../input/naval/WeaponTriggerController";
export interface GameSessionOptions {
  room: Room<WorldState>;
  name: string;
  container: HTMLElement;
  leave: () => void;
  publicConfig?: PublicGameConfig;
  profile?: LocalPlayerProfile;
  saveProfile?: () => void;
  onError?: (error: unknown) => void;
}
export class GameSession {
  readonly room: Room<WorldState>;
  private readonly name: string;
  private readonly container: HTMLElement;
  private readonly leave: () => void;
  private readonly profile?: LocalPlayerProfile;
  private readonly saveProfile: () => void;
  private readonly onError: (error: unknown) => void;
  private renderer!: WorldRenderer;
  private input!: BoatInputManager;
  private prediction: BoatPrediction;
  private loop!: GameLoop;
  private hud!: GameHud;
  private minimap!: MinimapView;
  private overlay = new ConnectionOverlay();
  private loading!: LoadingOverlay;
  private performance!: PerformanceOverlay;
  private audio = new AudioManager();
  private debug = new DebugPanel();
  private debugAccumulator = 0;
  private disposers: (() => void)[] = [];
  private sequence = 0;
  private sendAccumulator = 0;
  private probeAccumulator = 0;
  private diagnostics = new NetworkDiagnostics();
  private weapon!: WeaponTriggerController;
  private aimSequence = 0;
  private sailSequence = 0;
  private aimAccumulator = 0;
  private aimPoint: AimPoint | null = null;
  private recoveryHeld = 0;
  private recoverySent = false;
  private targetHits = 0;
  private waterImpacts = 0;
  private islandImpacts = 0;
  private ambientAudioAccumulator = 0;
  private readonly reducedMotion: boolean;
  private readonly publicConfig?: PublicGameConfig;
  private disposed = false;
  private initialized = false;
  private firstFrameReady = false;
  private started = false;
  constructor(options: GameSessionOptions) {
    this.room = options.room;
    this.name = options.name;
    this.container = options.container;
    this.leave = options.leave;
    this.publicConfig = options.publicConfig;
    this.profile = options.profile;
    this.saveProfile = options.saveProfile ?? (() => undefined);
    this.onError = options.onError ?? (() => undefined);
    this.reducedMotion =
      this.profile?.accessibilitySettings.reducedMotion ?? false;
    this.prediction = new BoatPrediction(this.publicConfig);
  }

  async initialize() {
    if (this.disposed) throw new Error("Gameplay session is disposed");
    if (this.initialized) return;
    this.renderer = new WorldRenderer(
      this.container,
      this.room.sessionId,
      this.room.state,
      this.publicConfig,
      this.profile?.graphicsSettings,
    );
    this.renderer.camera.setReducedMotion(this.reducedMotion);
    this.loading = new LoadingOverlay();
    this.performance = new PerformanceOverlay(
      this.publicConfig?.rendering.performanceOverlay,
    );
    this.input = new BoatInputManager(
      this.renderer.renderer.domElement,
      (ammo) =>
        this.room.send(NAVAL_CLIENT_MESSAGE.SELECT_AMMO, { ammoId: ammo }),
      (direction) => this.requestSail(direction),
    );
    this.weapon = new WeaponTriggerController((action) =>
      this.sendTrigger(action),
    );
    if (this.publicConfig) {
      this.audio.setMaximumSimultaneousSounds(
        this.publicConfig.audio.maximumSimultaneousSounds,
      );
      this.audio.setRandomization(
        this.publicConfig.audio.pitchVariation,
        this.publicConfig.audio.volumeVariation,
      );
      this.audio.setSpatialAttenuation(
        this.publicConfig.audio.spatialAttenuation,
      );
      if (!this.publicConfig.audio.enabled) this.audio.setMasterVolume(0);
    }
    this.hud = new GameHud(this.name, this.room.roomId, this.leave);
    this.minimap = new MinimapView(
      this.room.state,
      this.room.sessionId,
      this.profile?.minimapSettings ?? { ...DEFAULT_MINIMAP_SETTINGS },
      this.saveProfile,
    );
    if (this.profile) {
      this.audio.setMasterVolume(
        this.profile.audioSettings.muted ||
          this.publicConfig?.audio.enabled === false
          ? 0
          : this.profile.audioSettings.masterVolume,
      );
      this.audio.setEffectsVolume(this.profile.audioSettings.effectsVolume);
      this.audio.setUiVolume(this.profile.audioSettings.uiVolume);
      this.container.classList.toggle(
        "high-contrast",
        this.profile.accessibilitySettings.highContrast,
      );
    }
    this.container.append(
      this.hud.element,
      this.minimap.element,
      this.overlay.element,
      this.loading.element,
      this.performance.element,
      this.debug.element,
    );
    const unlockAudio = () => this.audio.unlock();
    this.container.addEventListener("pointerdown", unlockAudio, { once: true });
    this.disposers.push(() =>
      this.container.removeEventListener("pointerdown", unlockAudio),
    );
    void this.renderer.initialAssetsReady.catch((error) => {
      if (this.disposed) return;
      console.error("[BoatOps:Assets] Required gameplay asset failed", error);
      this.onError(error);
    });
    this.attach();
    this.input.enabled = true;
    await this.renderer.initialize();
    this.initialized = true;
  }

  async start() {
    if (this.disposed) throw new Error("Gameplay session is disposed");
    if (!this.initialized)
      throw new Error("Gameplay session is not initialized");
    if (this.started) return;
    this.started = true;
    this.loop = new GameLoop(
      (dt) => this.update(dt),
      (error) => {
        console.error("[BoatOps:Loop] Gameplay frame failed", error);
        if (!this.firstFrameReady) this.renderer.failFirstFrame(error);
        else this.onError(error);
      },
    );
    this.loop.start();
    this.renderer.renderer.domElement.dataset.gameLoop = "running";
    await this.renderer.waitForFirstFrame();
    this.firstFrameReady = true;
    this.loading.finish();
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.input) this.input.enabled = false;
    this.weapon?.cancel();
    this.loop?.stop();
    if (this.renderer)
      delete this.renderer.renderer.domElement.dataset.gameLoop;
    this.input?.dispose();
    this.disposers.splice(0).forEach((d) => d());
    this.hud?.element.remove();
    this.minimap?.dispose();
    this.overlay.element.remove();
    this.loading?.dispose();
    this.performance?.dispose();
    this.debug.dispose();
    this.audio.dispose();
    this.renderer?.dispose();
  }
  private attach() {
    const cb = Callbacks.get(this.room),
      drop = () => {
        this.input.enabled = false;
        this.weapon.cancel();
        this.renderer.entities.setLocalCharge(0, "HIDDEN");
        this.overlay.show("Connection interrupted — reconnecting…");
      },
      reconnect = () => {
        this.input.enabled = true;
        this.overlay.hide();
        const p = this.room.state.players.get(this.room.sessionId);
        if (p) this.prediction.reset(p);
      };
    this.room.onDrop(drop);
    this.room.onReconnect(reconnect);
    this.disposers.push(
      cb.onAdd("players", (p, id) => {
        this.renderer.entities.add(id, p);
        this.renderer.entities.update(id, p);
        if (id === this.room.sessionId) this.prediction.reset(p);
        this.hud.setCount(this.room.state.players.size);
        this.disposers.push(
          cb.onChange(p, () => {
            this.renderer.entities.update(id, p);
            if (id === this.room.sessionId)
              this.prediction.reconcile(p, this.room.state);
          }),
        );
      }),
      cb.onRemove("players", (_p, id) => {
        this.renderer.entities.remove(id);
        this.hud.setCount(this.room.state.players.size);
      }),
      cb.onAdd("projectiles", (p, id) => {
        this.renderer.entities.addProjectile(id, p);
        this.disposers.push(
          cb.onChange(p, () => this.renderer.entities.updateProjectile(id, p)),
        );
      }),
      cb.onRemove("projectiles", (_p, id) =>
        this.renderer.entities.removeProjectile(id),
      ),
      cb.onAdd("targets", (target, id) => {
        this.renderer.entities.addTarget(id, target);
        this.disposers.push(
          cb.onChange(target, () =>
            this.renderer.entities.updateTarget(id, target),
          ),
        );
      }),
      cb.onRemove("targets", (_target, id) =>
        this.renderer.entities.removeTarget(id),
      ),
      this.room.onMessage(
        NAVAL_SERVER_MESSAGE.SHOT_ACCEPTED,
        (e: ShotAcceptedMessage) => {
          this.renderer.entities.fire(e.ownerSessionId);
          const firingBoat = this.room.state.players.get(e.ownerSessionId);
          this.playSpatial(
            "cannon-support",
            firingBoat?.x ?? e.originX,
            firingBoat?.z ?? e.originZ,
          );
          if (
            e.ownerSessionId === this.room.sessionId &&
            e.clientShotSequence === this.weapon.shotSequence
          ) {
            const boat = this.room.state.players.get(this.room.sessionId);
            if (boat)
              this.weapon.accepted(boat.ammoId as "STANDARD" | "EXPLOSIVE");
            this.renderer.camera.kick(
              this.publicConfig?.combat.cameraKick ?? 1.2,
              this.publicConfig?.combat.shakeStrength ?? 0.22,
            );
            if (!this.reducedMotion && "vibrate" in navigator)
              navigator.vibrate?.(24);
          }
        },
      ),
      this.room.onMessage(NAVAL_SERVER_MESSAGE.SHOT_REJECTED, () => {}),
      this.room.onMessage(
        NAVAL_SERVER_MESSAGE.WATER_IMPACT,
        (e: { x: number; y: number; z: number }) => (
          this.renderer.impact(e.x, e.y, e.z, 0xb9f7ff),
          this.waterImpacts++,
          this.hud.setPlaygroundStats(
            this.targetHits,
            this.waterImpacts,
            this.islandImpacts,
          ),
          this.playSpatial("water-impact", e.x, e.z)
        ),
      ),
      this.room.onMessage(
        NAVAL_SERVER_MESSAGE.LAND_IMPACT,
        (e: { x: number; y: number; z: number }) => (
          this.renderer.impact(e.x, e.y, e.z, 0x8b6846),
          this.islandImpacts++,
          this.hud.setPlaygroundStats(
            this.targetHits,
            this.waterImpacts,
            this.islandImpacts,
          ),
          this.playSpatial("rock-impact", e.x, e.z)
        ),
      ),
      this.room.onMessage(
        NAVAL_SERVER_MESSAGE.BOAT_LAND_IMPACT,
        (raw: unknown) => {
          const event = validateBoatLandImpact(raw);
          if (!event) return;
          this.renderer.impact(event.x, event.y, event.z, 0x8b6846);
          this.islandImpacts++;
          this.hud.setPlaygroundStats(
            this.targetHits,
            this.waterImpacts,
            this.islandImpacts,
          );
          this.playSpatial("rock-impact", event.x, event.z);
          if (event.boatId !== this.room.sessionId) return;
          const multiplier =
            this.publicConfig?.collisions.cameraShakeMultiplier ?? 0.12;
          const shake = Math.min(0.45, event.impactSpeed * multiplier);
          if (!this.reducedMotion) this.renderer.camera.kick(shake, shake);
          if (event.damage > 0) this.hud.flashDamage();
        },
      ),
      this.room.onMessage(
        NAVAL_SERVER_MESSAGE.TARGET_HIT,
        (e: { x: number; y: number; z: number }) => {
          this.targetHits++;
          this.hud.setPlaygroundStats(
            this.targetHits,
            this.waterImpacts,
            this.islandImpacts,
          );
          this.renderer.impact(e.x, e.y, e.z, 0xffc15a);
        },
      ),
      this.room.onMessage(
        NAVAL_SERVER_MESSAGE.EXPLOSION,
        (e: { x: number; y: number; z: number }) => (
          this.renderer.impact(e.x, e.y, e.z, 0xff6b22),
          this.playSpatial("explosive-hit", e.x, e.z)
        ),
      ),
      this.room.onMessage(
        NAVAL_SERVER_MESSAGE.BOAT_DAMAGED,
        (event: { boatId: string }) => {
          const boat = this.room.state.players.get(event.boatId);
          if (!boat) return;
          this.renderer.impact(boat.x, boat.y + 0.7, boat.z, 0xe0a06b);
          this.playSpatial("wood-impact", boat.x, boat.z);
        },
      ),
      this.room.onMessage(
        NAVAL_SERVER_MESSAGE.BOAT_DESTROYED,
        (event: { boatId: string }) => {
          const boat = this.room.state.players.get(event.boatId);
          if (!boat) return;
          this.renderer.impact(boat.x, boat.y + 0.9, boat.z, 0xff6b22);
          this.playSpatial("explosive-hit", boat.x, boat.z);
        },
      ),
      this.room.onMessage(
        SERVER_MESSAGE.LATENCY_REPLY,
        (e: LatencyReplyMessage) => this.diagnostics.receive(e.nonce),
      ),
      () => this.room.onDrop.remove(drop),
      () => this.room.onReconnect.remove(reconnect),
    );
  }
  private update(dt: number) {
    this.loading.update(this.renderer.assets.progress());
    this.performance.update(dt, this.diagnostics.rtt);
    this.debugAccumulator += dt;
    this.sendAccumulator += dt;
    this.aimAccumulator += dt;
    this.probeAccumulator += dt;
    this.ambientAudioAccumulator += dt;
    const controls = this.input.snapshot();
    if (controls.recover) {
      this.recoveryHeld += dt;
      if (this.recoveryHeld >= 2 && !this.recoverySent) {
        this.room.send(NAVAL_CLIENT_MESSAGE.RECOVER_BOAT);
        this.recoverySent = true;
      }
    } else {
      this.recoveryHeld = 0;
      this.recoverySent = false;
    }
    this.weapon.update(controls);
    if (this.input.consumeCancellation()) this.weapon.cancel();
    const ocean = this.createOceanConfig(),
      projected = getPointerWorldAim(
        controls.pointerScreenX,
        controls.pointerScreenY,
        this.renderer.camera.camera,
        this.renderer.renderer.domElement,
        ocean,
        this.room.state.simulationTime,
      );
    if (projected) {
      const half = this.room.state.mapSize / 2;
      this.aimPoint = {
        x: Math.max(-half, Math.min(half, projected.x)),
        y: projected.y,
        z: Math.max(-half, Math.min(half, projected.z)),
      };
      this.input.setAimWorld(this.aimPoint.x, this.aimPoint.y, this.aimPoint.z);
    }
    const inputRate =
      this.publicConfig?.networking.inputSendRateHz ?? CLIENT_INPUT_RATE;
    const aimRate =
      this.publicConfig?.networking.aimSendRateHz ?? AIM_NETWORK_RATE;
    if (this.sendAccumulator >= 1 / inputRate) {
      const sample = this.sendAccumulator;
      this.sendAccumulator = 0;
      const input: BoatInputMessage = {
        sequence: ++this.sequence,
        throttle: controls.throttle,
        steering: controls.steering,
      };
      this.room.send(NAVAL_CLIENT_MESSAGE.BOAT_INPUT, input);
      this.prediction.apply(input, sample, this.room.state);
    }
    if (this.aimPoint && this.aimAccumulator >= 1 / aimRate) {
      this.aimAccumulator = 0;
      this.room.send(NAVAL_CLIENT_MESSAGE.WEAPON_AIM, {
        inputSequence: ++this.aimSequence,
        aimX: this.aimPoint.x,
        aimY: this.aimPoint.y,
        aimZ: this.aimPoint.z,
      });
    }
    if (this.probeAccumulator >= 2) {
      this.probeAccumulator = 0;
      this.room.send(CLIENT_MESSAGE.LATENCY_PROBE, {
        nonce: this.diagnostics.createProbe(),
      });
    }
    const local = this.room.state.players.get(this.room.sessionId);
    if (local) {
      if (this.ambientAudioAccumulator >= 1.8) {
        this.ambientAudioAccumulator = 0;
        const relativeWind = Math.atan2(
          Math.sin(
            Math.atan2(
              this.room.state.wind.directionX,
              this.room.state.wind.directionZ,
            ) - local.rotationY,
          ),
          Math.cos(
            Math.atan2(
              this.room.state.wind.directionX,
              this.room.state.wind.directionZ,
            ) - local.rotationY,
          ),
        );
        if (local.sailDeployment > 0.2 && Math.abs(relativeWind) > 2.35)
          this.playSpatial("sail-flutter", local.x, local.z);
        else if (Math.abs(local.rowingForce) > 0.8)
          this.playSpatial("rowing", local.x, local.z);
        else if (
          this.room.state.wind.speed * this.room.state.wind.gustMultiplier >
          8
        )
          this.audio.play("strong-wind");
        else if (this.room.state.turbulence > 0.55 && local.linearSpeed > 3)
          this.playSpatial("wave-hull", local.x, local.z);
      }
      this.renderer.entities.setPredicted(
        this.room.sessionId,
        this.prediction.rendered,
        local,
      );
      this.renderer.camera.follow(
        this.prediction.rendered.x,
        this.prediction.rendered.y,
        this.prediction.rendered.z,
        this.prediction.rendered.yaw,
        this.prediction.rendered.pitch,
        this.prediction.rendered.roll,
        dt,
        this.aimPoint ?? undefined,
        controls.secondaryPressed,
      );
      const aimState = this.cursorState(local);
      this.renderer.entities.setLocalCharge(
        this.weapon.charge,
        this.weapon.reloading
          ? "RELOADING"
          : this.weapon.charging
            ? "CHARGING"
            : "HIDDEN",
        this.reducedMotion,
      );
      if (this.aimPoint)
        this.renderer.updateAim(
          this.aimPoint,
          aimState,
          local,
          this.weapon.charge,
        );
      const half = this.room.state.mapSize / 2,
        border = Math.max(Math.abs(local.x), Math.abs(local.z)) > half - 10;
      this.hud.update(
        local,
        this.weapon.charge,
        aimState,
        this.weapon.reloading,
        this.room.state.turbulence,
        border,
        this.room.state,
      );
      const weapon =
        this.publicConfig?.weapons.definitions[local.weaponDefinitionId] ??
        BASIC_CANNON;
      this.minimap.update({
        local: {
          x: this.prediction.rendered.x,
          z: this.prediction.rendered.z,
          yaw: this.prediction.rendered.yaw,
        },
        aim: this.aimPoint ?? undefined,
        weapon,
        aimValid: aimState === "VALID",
      });
      if (this.debugAccumulator >= 0.5) {
        this.debugAccumulator = 0;
        const render = this.renderer.diagnostics();
        this.debug.update({
          fps: Math.round(1 / Math.max(dt, 0.001)),
          room: this.room.roomId,
          session: this.room.sessionId,
          players: this.room.state.players.size,
          tick: this.room.state.serverTick,
          sequence: this.sequence,
          acknowledged: local.lastProcessedInputSequence,
          pending: this.prediction.pendingCount,
          rtt: this.diagnostics.rtt,
          state: `water ${Math.round(this.room.state.turbulence * 100)}%`,
          authoritative: { x: local.x, z: local.z },
          predicted: {
            x: this.prediction.rendered.x,
            z: this.prediction.rendered.z,
          },
          correction: Math.hypot(
            local.x - this.prediction.rendered.x,
            local.z - this.prediction.rendered.z,
          ),
          assets: render,
        });
      }
    } else this.renderer.entities.setLocalCharge(0, "HIDDEN");
    this.renderer.render(dt, this.room.state.simulationTime);
  }

  private createOceanConfig() {
    const physics = this.publicConfig?.ocean.physics;
    const seaState =
      this.publicConfig?.ocean.seaStates[this.room.state.seaState];
    return createOceanConfig(
      this.room.state.oceanSeed || this.room.state.mapSeed,
      this.room.state.turbulence,
      physics,
      seaState?.amplitudeMultiplier ?? 1,
      seaState?.speedMultiplier ?? 1,
    );
  }

  private playSpatial(id: string, x: number, z: number) {
    const listener = this.room.state.players.get(this.room.sessionId);
    if (!listener) return this.audio.play(id);
    const dx = x - listener.x;
    const dz = z - listener.z;
    const rightX = Math.cos(listener.rotationY);
    const rightZ = -Math.sin(listener.rotationY);
    const distance = Math.hypot(dx, dz);
    this.audio.play(id, "effect", {
      distance,
      pan: distance > 0 ? (dx * rightX + dz * rightZ) / distance : 0,
    });
  }
  private sendTrigger(action: TriggerAction) {
    const message = {
      weaponSlot: "PRIMARY",
      clientShotSequence: action.sequence,
    };
    this.room.send(
      action.type === "START"
        ? NAVAL_CLIENT_MESSAGE.TRIGGER_START
        : action.type === "RELEASE"
          ? NAVAL_CLIENT_MESSAGE.TRIGGER_RELEASE
          : NAVAL_CLIENT_MESSAGE.TRIGGER_CANCEL,
      message,
    );
  }

  private requestSail(direction: -1 | 1) {
    const boat = this.room.state.players.get(this.room.sessionId);
    if (!boat || !boat.alive || !this.publicConfig?.features.sailing) return;
    const current = (boat.targetSailState || boat.sailState || "FURLED") as
      | "FURLED"
      | "HALF"
      | "FULL";
    const states =
      direction < 0
        ? { FULL: "HALF", HALF: "FURLED" }
        : { FURLED: "HALF", HALF: "FULL" };
    const target = states[current as keyof typeof states];
    if (!target) return;
    this.room.send(NAVAL_CLIENT_MESSAGE.SET_SAIL_STATE, {
      sailState: target,
      inputSequence: ++this.sailSequence,
    });
  }
  private cursorState(
    boat: import("@game/protocol").PlayerState,
  ):
    | "VALID"
    | "OUT_OF_RANGE"
    | "OUTSIDE_WEAPON_ARC"
    | "RELOADING"
    | "OBSTRUCTED" {
    if (this.weapon.reloading) return "RELOADING";
    if (!this.aimPoint) return "OUT_OF_RANGE";
    const weapon =
      this.publicConfig?.weapons.definitions[boat.weaponDefinitionId] ??
      BASIC_CANNON;
    const dx = this.aimPoint.x - boat.x,
      dz = this.aimPoint.z - boat.z,
      distance = Math.hypot(dx, dz);
    if (distance > 140) return "OUT_OF_RANGE";
    const relative = Math.atan2(
      Math.sin(Math.atan2(dx, dz) - boat.rotationY),
      Math.cos(Math.atan2(dx, dz) - boat.rotationY),
    );
    if (
      relative < weapon.minimumRelativeYaw ||
      relative > weapon.maximumRelativeYaw
    )
      return "OUTSIDE_WEAPON_ARC";
    if (
      this.room.state.islands.some(
        (i) =>
          Math.hypot(
            this.aimPoint!.x - i.centerX,
            this.aimPoint!.z - i.centerZ,
          ) < i.radius,
      )
    )
      return "OBSTRUCTED";
    return "VALID";
  }
}
