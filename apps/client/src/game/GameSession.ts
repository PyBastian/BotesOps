import type { Room } from "@colyseus/sdk";
import type { PublicGameConfig } from "@game/config/public";
import {
  CLIENT_INPUT_RATE,
  AIM_NETWORK_RATE,
  BASIC_CANNON,
  CLIENT_MESSAGE,
  NAVAL_CLIENT_MESSAGE,
  type BoatInputMessage,
  type WorldState,
  createOceanConfig,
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
  DEFAULT_GRAPHICS_SETTINGS,
  DEFAULT_MINIMAP_SETTINGS,
  type LocalPlayerProfile,
} from "../profile/PlayerProfile";
import { MinimapView } from "../minimap/MinimapView";
import type { MobileExperienceController } from "../platform/MobileExperienceController";
import { MobileControlsView } from "../input/mobile/MobileControlsView";
import { MobileGameHud } from "../ui/mobile/MobileGameHud";
import { MatchOverlay } from "../ui/MatchOverlay";
import { bindGameRoom } from "./bindGameRoom";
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
  mobileExperience?: MobileExperienceController;
  saveProfile?: () => void;
  onError?: (error: unknown) => void;
}
export class GameSession {
  readonly room: Room<WorldState>;
  private readonly name: string;
  private readonly container: HTMLElement;
  private readonly leave: () => void;
  private readonly profile?: LocalPlayerProfile;
  private readonly mobileExperience?: MobileExperienceController;
  private readonly saveProfile: () => void;
  private readonly onError: (error: unknown) => void;
  private renderer!: WorldRenderer;
  private input!: BoatInputManager;
  private prediction: BoatPrediction;
  private loop!: GameLoop;
  private hud!: GameHud;
  private minimap!: MinimapView;
  private mobileControls?: MobileControlsView;
  private mobileHud?: MobileGameHud;
  private match!: MatchOverlay;
  private mobileDisposer?: () => unknown;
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
  private stuckSeconds = 0;
  private targetHits = 0;
  private waterImpacts = 0;
  private islandImpacts = 0;
  private ambientAudioAccumulator = 0;
  private cachedOceanConfig?: ReturnType<typeof createOceanConfig>;
  private cachedOceanConfigKey = "";
  private lastFrameTimeMs = 0;
  private readonly reducedMotion: boolean;
  private readonly publicConfig?: PublicGameConfig;
  private readonly sessionStartedAt = performance.now();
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
    this.mobileExperience = options.mobileExperience;
    this.saveProfile = options.saveProfile ?? (() => undefined);
    this.onError = options.onError ?? (() => undefined);
    this.reducedMotion =
      this.profile?.accessibilitySettings.reducedMotion ?? false;
    this.prediction = new BoatPrediction(this.publicConfig);
  }

  async initialize() {
    if (this.disposed) throw new Error("Gameplay session is disposed");
    if (this.initialized) return;
    const graphicsSettings = this.mobileExperience?.mobile
      ? {
          ...(this.profile?.graphicsSettings ?? DEFAULT_GRAPHICS_SETTINGS),
          shadowsEnabled: false,
          environmentQuality: "LOW" as const,
          effectsQuality: "LOW" as const,
          maxPixelRatio: 1 as const,
        }
      : this.profile?.graphicsSettings;
    this.renderer = new WorldRenderer(
      this.container,
      this.room.sessionId,
      this.room.state,
      this.publicConfig,
      graphicsSettings,
    );
    this.renderer.camera.setReducedMotion(this.reducedMotion);
    this.loading = new LoadingOverlay();
    this.performance = new PerformanceOverlay({
      ...this.publicConfig?.rendering.performanceOverlay,
      enabled:
        import.meta.env.DEV &&
        (this.publicConfig?.rendering.performanceOverlay.enabled ?? true),
    });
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
    this.match = new MatchOverlay(this.leave, () =>
      this.room.send(NAVAL_CLIENT_MESSAGE.REQUEST_REMATCH),
    );
    this.minimap = new MinimapView(
      this.room.state,
      this.room.sessionId,
      this.profile?.minimapSettings ?? { ...DEFAULT_MINIMAP_SETTINGS },
      this.saveProfile,
    );
    if (this.mobileExperience?.mobile && this.profile) {
      this.input.setMobileMode(true);
      this.mobileControls = new MobileControlsView(
        this.renderer.renderer.domElement,
        this.input,
        this.profile.mobileControls,
        {
          zoom: (delta) => this.renderer.camera.zoom(delta),
          pause: () => this.mobileControls?.setPaused(true),
        },
      );
      this.mobileHud = new MobileGameHud(this.profile, this.room.roomId, {
        fullscreen: () => this.mobileExperience?.requestImmersive(true),
        pause: () => this.mobileControls?.setPaused(true),
        resume: () => this.mobileControls?.setPaused(false),
        leave: this.leave,
        changed: () => {
          this.mobileControls?.setSettings(this.profile!.mobileControls);
          this.container.classList.toggle(
            "high-contrast",
            this.profile!.accessibilitySettings.highContrast,
          );
          this.renderer.camera.setReducedMotion(
            this.profile!.accessibilitySettings.reducedMotion,
          );
          this.saveProfile();
        },
      });
      this.minimap.setMobileMode(true, (expanded) =>
        this.mobileControls?.setPaused(expanded),
      );
      this.mobileDisposer = this.mobileExperience.subscribe(({ portrait }) => {
        this.input.enabled = !portrait;
        this.mobileControls?.setBlocked(portrait);
        if (portrait) {
          this.input.clearMobileState();
          this.weapon.cancel();
          this.mobileHud?.setMessage("ROTATE DEVICE TO SAIL");
        }
      });
    }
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
      this.match.element,
      this.loading.element,
      this.performance.element,
      this.debug.element,
    );
    if (this.mobileControls) this.container.append(this.mobileControls.element);
    if (this.mobileHud) this.container.append(this.mobileHud.element);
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
    this.input.enabled = false;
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
    const loadTimeMs = performance.now() - this.sessionStartedAt;
    this.renderer.renderer.domElement.dataset.firstFrameMs =
      loadTimeMs.toFixed(0);
    this.renderer.renderer.domElement.dataset.loadTimeMs =
      loadTimeMs.toFixed(0);
    this.performance.markReady(loadTimeMs);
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
    this.mobileDisposer?.();
    this.mobileControls?.dispose();
    this.mobileHud?.dispose();
    this.match?.dispose();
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
    bindGameRoom({
      room: this.room,
      input: this.input,
      weapon: this.weapon,
      renderer: this.renderer,
      prediction: this.prediction,
      hud: this.hud,
      overlay: this.overlay,
      diagnostics: this.diagnostics,
      disposers: this.disposers,
      publicConfig: this.publicConfig,
      reducedMotion: this.reducedMotion,
      playSpatial: (id, x, z) => this.playSpatial(id, x, z),
      recordWaterImpact: () => {
        this.waterImpacts++;
        this.hud.setPlaygroundStats(
          this.targetHits,
          this.waterImpacts,
          this.islandImpacts,
        );
      },
      recordIslandImpact: () => {
        this.islandImpacts++;
        this.hud.setPlaygroundStats(
          this.targetHits,
          this.waterImpacts,
          this.islandImpacts,
        );
      },
      recordTargetHit: () => {
        this.targetHits++;
        this.hud.setPlaygroundStats(
          this.targetHits,
          this.waterImpacts,
          this.islandImpacts,
        );
      },
      showPowerup: (kind, seconds) => {
        this.hud.showPowerup(kind, seconds);
        this.mobileHud?.showPowerup(kind, seconds);
      },
    });
  }
  private update(dt: number) {
    const startedAt = performance.now();
    this.match.update(this.room.state, this.room.sessionId);
    const canControl =
      this.room.state.matchState === "PLAYING" &&
      !(this.mobileExperience?.portrait ?? false);
    if (this.input.enabled !== canControl) {
      this.input.enabled = canControl;
      if (!canControl) {
        this.input.clear();
        this.weapon.cancel();
        this.aimPoint = null;
      }
    }
    this.loading.update(this.renderer.assets.progress());
    this.performance.update(
      dt,
      this.diagnostics.rtt,
      this.room.state.players.size,
    );
    this.debugAccumulator += dt;
    this.sendAccumulator += dt;
    this.aimAccumulator += dt;
    this.probeAccumulator += dt;
    this.ambientAudioAccumulator += dt;
    const controls = this.input.snapshot();
    if (canControl && controls.recover) {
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
    if (canControl && this.sendAccumulator >= 1 / inputRate) {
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
    if (canControl && this.aimPoint && this.aimAccumulator >= 1 / aimRate) {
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
      );
      this.renderer.camera.follow(
        this.prediction.rendered.x,
        this.prediction.rendered.y,
        this.prediction.rendered.z,
        this.prediction.rendered.yaw,
        this.prediction.rendered.pitch,
        this.prediction.rendered.roll,
        this.prediction.rendered.linearSpeed,
        dt,
        this.aimPoint ?? undefined,
        controls.secondaryPressed,
      );
      const aimState = this.cursorState(local);
      const aiming =
        controls.primaryPressed ||
        this.weapon.charging ||
        this.weapon.reloading;
      this.renderer.entities.setLocalCharge(
        this.weapon.charge,
        this.weapon.reloading
          ? "RELOADING"
          : this.weapon.charging
            ? "CHARGING"
            : "HIDDEN",
        this.reducedMotion,
      );
      if (this.aimPoint && aiming)
        this.renderer.updateAim(
          this.aimPoint,
          aimState,
          local,
          this.weapon.charge,
          dt,
        );
      else this.renderer.hideAim();
      const half = this.room.state.mapSize / 2,
        border = Math.max(Math.abs(local.x), Math.abs(local.z)) > half - 10;
      this.hud.update(
        local,
        this.weapon.charge,
        aimState,
        aiming,
        this.weapon.reloading,
        border,
        this.room.state,
      );
      this.mobileHud?.update(
        local,
        aimState,
        aiming,
        this.weapon.reloading,
        border,
        this.room.state,
      );
      const capsized =
        Math.abs(local.roll) > 0.75 || Math.abs(local.pitch) > 0.75;
      if (
        canControl &&
        Math.abs(controls.throttle) > 0.5 &&
        local.linearSpeed < 0.25
      )
        this.stuckSeconds += dt;
      else this.stuckSeconds = 0;
      this.mobileControls?.setRecoveryAvailable(
        capsized || this.stuckSeconds > 2.5,
      );
      this.mobileControls?.update(this.weapon.charge, this.weapon.reloading);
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
          assets: { ...render, frameMs: this.lastFrameTimeMs },
        });
      }
    } else this.renderer.entities.setLocalCharge(0, "HIDDEN");
    this.renderer.render(dt, this.room.state.simulationTime);
    this.lastFrameTimeMs = performance.now() - startedAt;
  }

  private createOceanConfig() {
    const state = this.room.state;
    const physics = this.publicConfig?.ocean.physics;
    const seaState = this.publicConfig?.ocean.seaStates[state.seaState];
    const seed = state.oceanSeed || state.mapSeed;
    const amplitude = seaState?.amplitudeMultiplier ?? 1;
    const speed = seaState?.speedMultiplier ?? 1;
    const key = `${seed}:${state.turbulence}:${amplitude}:${speed}`;
    if (key === this.cachedOceanConfigKey && this.cachedOceanConfig)
      return this.cachedOceanConfig;
    this.cachedOceanConfigKey = key;
    this.cachedOceanConfig = createOceanConfig(
      seed,
      state.turbulence,
      physics,
      amplitude,
      speed,
    );
    return this.cachedOceanConfig;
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
    if (action.type === "START") this.audio.play("cannon-charge", "ui");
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
    if (!boat || !boat.alive || !this.publicConfig?.sailing.enabled) return;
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
    this.playSpatial("sail-deploy", boat.x, boat.z);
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
