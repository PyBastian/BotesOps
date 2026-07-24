import {
  AmbientLight,
  Color,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  RingGeometry,
  Scene,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from "three";
import {
  BOATS,
  PlayerState,
  blendOceanConfig,
  blendWindState,
  calculateWindState,
  createOceanConfig,
  damp,
  sampleHullBuoyancy,
  simulateBoat,
  type BoatSnapshot,
  type PlayerLoadoutSelection,
  type SailState,
  type SailingDefinition,
  type WindSimulationDefinition,
  type WindState,
} from "@game/protocol";
import type { PublicGameConfig } from "@game/config/public";
import { PlayerEntity } from "./PlayerEntity";
import { OceanRenderer } from "./naval/OceanRenderer";
import { disposeObject } from "./ResourceTracker";
import { parseMenuPreviewConfig } from "./menuPreviewConfig";

const FALLBACK_SAILING: SailingDefinition = {
  enabled: true,
  defaultState: "FURLED",
  transition: {
    furledToHalfSeconds: 1,
    halfToFullSeconds: 1,
    fullToHalfSeconds: 1,
    halfToFurledSeconds: 1,
    minimumChangeIntervalSeconds: 0,
  },
  states: {
    FURLED: {
      deployment: 0,
      windForceMultiplier: 0,
      lateralForceMultiplier: 0,
      steeringMultiplier: 0.8,
      stabilityMultiplier: 1,
      dragMultiplier: 1,
    },
    HALF: {
      deployment: 0.5,
      windForceMultiplier: 0.8,
      lateralForceMultiplier: 0.7,
      steeringMultiplier: 0.9,
      stabilityMultiplier: 0.8,
      dragMultiplier: 1.05,
    },
    FULL: {
      deployment: 1,
      windForceMultiplier: 1,
      lateralForceMultiplier: 1,
      steeringMultiplier: 0.75,
      stabilityMultiplier: 0.6,
      dragMultiplier: 1.1,
    },
  },
  efficiency: {
    directTailwind: 1,
    rearQuarter: 0.8,
    crosswind: 0.6,
    frontQuarter: 0.2,
    directHeadwind: -0.25,
    smoothing: 0.2,
  },
  physics: {
    forwardForceMultiplier: 1,
    lateralForceMultiplier: 1,
    yawTorqueMultiplier: 0.02,
    rollTorqueMultiplier: 0.01,
    maximumSailBonusSpeed: 8,
    absoluteMaximumSpeed: 22,
    softSpeedLimitStart: 17,
    headwindDragMultiplier: 1.5,
    airborneForceMultiplier: 0.2,
    shallowWaterForceMultiplier: 0.65,
  },
};

const FALLBACK_WIND: WindSimulationDefinition = {
  preset: {
    baseSpeed: 6,
    minimumSpeed: 3,
    maximumSpeed: 9,
    directionVariationDeg: 20,
    directionChangeSpeed: 0.025,
    gustFrequency: 0.14,
    gustStrength: 0.28,
    gustDurationSeconds: 3,
  },
  seed: 9217,
  baseDirectionDeg: 35,
  directionMode: "slow_shifting",
};

export interface PreviewConfiguration {
  seaState?: string;
  windPreset?: string;
  windDirection?: "HEADWIND" | "CROSSWIND" | "TAILWIND";
  lightingPreset?: "DAY" | "SUNSET" | "MOONLIGHT";
}

export interface PreviewOptions {
  menu?: boolean;
  mobile?: boolean;
}

export class CustomizationPreviewRenderer {
  readonly element = document.createElement("canvas");
  readonly ready: Promise<void>;
  readonly failed: boolean;
  private readonly camera = new PerspectiveCamera(38, 1, 0.1, 100);
  private readonly scene = new Scene();
  private readonly config;
  private readonly publicConfig?: PublicGameConfig;
  private readonly menuFraming: boolean;
  private readonly mobile: boolean;
  private readonly playerState = new PlayerState();
  private readonly ocean!: OceanRenderer;
  private readonly player!: PlayerEntity;
  private readonly renderer?: WebGLRenderer;
  private readonly effects = new Group();
  private foam!: Mesh;
  private wake!: Mesh;
  private readonly spray: Mesh[] = [];
  private oceanConfig;
  private targetOceanConfig;
  private seaState: string;
  private windDefinition: WindSimulationDefinition;
  private wind: WindState;
  private boat: BoatSnapshot;
  private sailRuntime = {
    currentState: "FULL" as SailState,
    targetState: "FULL" as SailState,
    deployment: 1,
    transitionStartedAtTick: 0,
  };
  private angle = 0.65;
  private elevation = 0.55;
  private distance: number;
  private pointerId?: number;
  private previousX = 0;
  private previousY = 0;
  private inactive = 0;
  private frame = 0;
  private lastFrame = 0;
  private simulationTime = 0;
  private disposed = false;
  private reducedMotion = false;
  private sailingDemo = false;
  private autoRotation = true;
  private sun?: DirectionalLight;
  private cameraTarget = new Vector3();
  private renderTarget = new Vector3();
  private visualY = 0.5;
  private visualPitch = 0;
  private visualRoll = 0;

  constructor(
    private readonly container: HTMLElement,
    selection: PlayerLoadoutSelection,
    publicConfig?: PublicGameConfig,
    forceReducedMotion = false,
    options: PreviewOptions = {},
  ) {
    this.publicConfig = publicConfig;
    this.menuFraming = options.menu ?? false;
    this.mobile = options.mobile ?? false;
    this.config = parseMenuPreviewConfig(publicConfig?.menuPreview);
    this.reducedMotion = forceReducedMotion;
    this.distance = Math.min(
      this.config.camera.maximumDistance,
      Math.max(
        this.config.camera.minimumDistance,
        Math.max(
          this.config.camera.defaultDistance,
          this.menuFraming
            ? this.config.camera.maximumDistance
            : this.config.camera.defaultDistance,
        ),
      ),
    );
    this.seaState = publicConfig?.ocean.seaStates.normal
      ? "normal"
      : (Object.keys(publicConfig?.ocean.seaStates ?? {})[0] ?? "normal");
    this.oceanConfig = this.makeOceanConfig(this.seaState);
    this.targetOceanConfig = this.oceanConfig;
    this.windDefinition = this.makeWindDefinition(
      publicConfig?.wind.preset ?? "normal",
    );
    this.wind = calculateWindState(this.windDefinition, 0);
    this.boat = {
      x: 0,
      y: 0.5,
      z: 0,
      velocityX: 0,
      velocityY: 0,
      velocityZ: 0,
      yaw: 0,
      pitch: 0,
      roll: 0,
      yawVelocity: 0,
      pitchVelocity: 0,
      rollVelocity: 0,
      linearSpeed: 0,
      angularSpeed: 0,
      throttle: 0,
      steering: 0,
      grounded: false,
      inShallowWater: false,
    };

    this.element.className = "preview-canvas";
    if (!this.config.enabled) {
      this.failed = true;
      this.ready = Promise.resolve();
      return;
    }
    try {
      this.renderer = new WebGLRenderer({
        canvas: this.element,
        antialias: !this.mobile,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch (error) {
      this.failed = true;
      this.ready = Promise.resolve();
      if (import.meta.env.DEV) console.warn("Menu preview unavailable", error);
      return;
    }
    this.failed = false;
    this.renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        this.mobile ? 1 : this.config.maximumPixelRatio,
      ) *
        this.config.renderScale *
        (this.mobile ? 0.8 : 1),
    );
    this.renderer.outputColorSpace = "srgb";
    const previewBackground = new Color(
      publicConfig?.sky.horizonColor ?? 0x62b9c8,
    ).lerp(new Color(publicConfig?.sky.zenithColor ?? 0x159ec9), 0.42);
    this.renderer.setClearColor(previewBackground, 1);
    this.renderer.toneMapping = 4;
    this.renderer.toneMappingExposure = 1.3;
    this.scene.background = previewBackground;
    this.scene.fog = new Fog(previewBackground, 14, 38);
    this.scene.add(
      new HemisphereLight(
        publicConfig?.sky.zenithColor ?? 0xd8f5ff,
        0x31525b,
        1.9,
      ),
    );
    this.scene.add(new AmbientLight(0xb4d5d6, 0.36));
    const lanternLight = new DirectionalLight(
      publicConfig?.sky.sunColor ?? 0xffd39c,
      2.35,
    );
    lanternLight.position.set(-8, 12, 6);
    lanternLight.castShadow = !this.mobile;
    if (!this.mobile) lanternLight.shadow.mapSize.set(512, 512);
    this.scene.add(lanternLight);
    this.sun = lanternLight;
    const moon = new Mesh(
      new SphereGeometry(1.65, 20, 12),
      new MeshBasicMaterial({ color: publicConfig?.sky.sunColor ?? 0xffe394 }),
    );
    moon.position.set(-8, 8, -24);
    this.scene.add(moon);
    this.ocean = new OceanRenderer(
      this.config.previewWorldSize,
      this.oceanConfig,
      this.mobile
        ? Math.max(32, Math.round(this.config.oceanResolution * 0.7))
        : this.config.oceanResolution,
      publicConfig?.ocean.visual,
    );
    this.scene.add(this.ocean.mesh);

    Object.assign(this.playerState, {
      displayName: "",
      x: 0,
      y: 0.5,
      z: 0,
      color: 0x1677b8,
      health: 100,
      maxHealth: 100,
      alive: true,
      connected: true,
      invulnerable: false,
      rotationY: 0,
      pitch: 0,
      roll: 0,
      sailState: "FULL",
      targetSailState: "FULL",
      sailDeployment: 1,
    });
    this.player = new PlayerEntity(this.playerState, false, publicConfig);
    this.player.setWind(this.wind);
    this.scene.add(this.player.root);
    this.createEffects();
    this.setSelection(selection);
    this.ready = Promise.resolve();
    this.element.addEventListener("pointerdown", this.pointerDown);
    this.element.addEventListener("pointermove", this.pointerMove);
    this.element.addEventListener("pointerup", this.pointerUp);
    this.element.addEventListener("pointercancel", this.pointerUp);
    this.element.addEventListener("wheel", this.wheel, { passive: false });
    window.addEventListener("resize", this.resize);
    document.addEventListener("visibilitychange", this.visibilityChanged);
    this.element.addEventListener("webglcontextlost", this.contextLost);
    container.append(this.element);
    this.resize();
    requestAnimationFrame(this.resize);
    this.frame = requestAnimationFrame(this.render);
  }

  setSelection(selection: PlayerLoadoutSelection) {
    if (this.failed) return;
    const customSail = selection.sailCosmeticProfile.customSail;
    Object.assign(this.playerState, {
      boatDefinitionId: selection.boatDefinitionId,
      weaponDefinitionId: selection.weaponDefinitionId,
      ammunitionDefinitionId: selection.ammunitionDefinitionId,
      hullColorId: selection.cosmeticProfile.hullColorId,
      secondaryColorId: selection.cosmeticProfile.secondaryColorId,
      trimColorId: selection.cosmeticProfile.trimColorId,
      hullPatternId: selection.cosmeticProfile.hullPatternId,
      emblemId: selection.cosmeticProfile.emblemId,
      weaponFinishId: selection.cosmeticProfile.weaponFinishId,
      sailColorId: selection.sailCosmeticProfile.sailColorId,
      sailPatternId: selection.sailCosmeticProfile.sailPatternId,
      sailEmblemId: selection.sailCosmeticProfile.sailEmblemId,
      ropeColorId: selection.sailCosmeticProfile.ropeColorId,
      customSailAssetId: customSail?.assetId ?? "",
      customSailFit: customSail?.fit ?? "COVER",
      customSailScale: customSail?.scale ?? 1,
      customSailOffsetX: customSail?.offsetX ?? 0,
      customSailOffsetY: customSail?.offsetY ?? 0,
      customSailRotation: customSail?.rotation ?? 0,
      customSailMirrorX: customSail?.mirrorX ?? false,
      customSailMirrorY: customSail?.mirrorY ?? false,
      customSailOpacity: customSail?.opacity ?? 1,
      customSailTint: customSail?.tint ?? "",
      customSailPreserveColors: customSail?.preserveColors ?? true,
    });
    Object.assign(this.playerState.customization, {
      hullColor: selection.cosmeticProfile.hullColor ?? "",
      deckColor: selection.cosmeticProfile.deckColor ?? "",
      weaponColor: selection.cosmeticProfile.weaponColor ?? "",
      sailColor: selection.sailCosmeticProfile.sailColor ?? "",
      ropeColor: selection.sailCosmeticProfile.ropeColor ?? "",
    });
    this.player.setCosmetics(
      selection.cosmeticProfile,
      selection.sailCosmeticProfile,
    );
  }

  updateConfiguration(configuration: PreviewConfiguration) {
    if (this.failed) return;
    if (configuration.seaState && configuration.seaState !== this.seaState) {
      this.seaState = configuration.seaState;
      this.targetOceanConfig = this.makeOceanConfig(this.seaState);
    }
    if (configuration.windPreset)
      this.windDefinition = this.makeWindDefinition(configuration.windPreset);
    if (configuration.windDirection) {
      this.windDefinition = {
        ...this.windDefinition,
        baseDirectionDeg:
          configuration.windDirection === "HEADWIND"
            ? 180
            : configuration.windDirection === "CROSSWIND"
              ? 90
              : 0,
        directionMode: "fixed",
      };
    }
    if (configuration.lightingPreset) {
      const presets = {
        DAY: { background: 0x65b7c8, light: 0xffe9b8, intensity: 2.6 },
        SUNSET: { background: 0x9b5268, light: 0xffad70, intensity: 2.35 },
        MOONLIGHT: { background: 0x163d59, light: 0xc7e4f5, intensity: 1.7 },
      } as const;
      const preset = presets[configuration.lightingPreset];
      this.scene.background = new Color(preset.background);
      if (this.scene.fog) this.scene.fog.color.setHex(preset.background);
      this.sun?.color.setHex(preset.light);
      if (this.sun) this.sun.intensity = preset.intensity;
    }
  }

  setAutoRotation(value: boolean) {
    this.autoRotation = value;
    this.inactive = 0;
  }

  setPreviewSail(state: SailState) {
    this.sailRuntime.targetState = state;
  }

  startPreviewSail() {
    this.sailingDemo = true;
    this.setPreviewSail("FULL");
  }

  stopPreviewSail() {
    this.sailingDemo = false;
    this.boat.velocityX = 0;
    this.boat.velocityZ = 0;
    this.setPreviewSail("FURLED");
  }

  resetPosition() {
    this.boat.x = 0;
    this.boat.z = 0;
    this.boat.velocityX = 0;
    this.boat.velocityZ = 0;
    this.boat.yaw = 0;
  }

  resetCamera() {
    this.angle = 0.65;
    this.elevation = 0.55;
    this.distance = Math.min(
      this.config.camera.maximumDistance,
      Math.max(
        this.config.camera.minimumDistance,
        Math.max(
          this.config.camera.defaultDistance,
          this.menuFraming
            ? this.config.camera.maximumDistance
            : this.config.camera.defaultDistance,
        ),
      ),
    );
    this.inactive = 0;
  }

  firePreview() {
    if (!this.failed) this.player.fire();
  }

  setReducedMotion(value: boolean) {
    this.reducedMotion = value;
  }

  private makeOceanConfig(seaState: string) {
    const state = this.publicConfig?.ocean.seaStates[seaState] ??
      this.publicConfig?.ocean.seaStates.normal ?? {
        turbulence: 0.45,
        amplitudeMultiplier: 1,
        speedMultiplier: 1,
      };
    return createOceanConfig(
      this.config.oceanSeed,
      state.turbulence,
      this.publicConfig?.ocean.physics,
      state.amplitudeMultiplier,
      state.speedMultiplier,
    );
  }

  private makeWindDefinition(presetId: string): WindSimulationDefinition {
    const wind = this.publicConfig?.wind;
    const preset = wind?.presets[presetId] ?? wind?.presets[wind.preset];
    return {
      preset: preset ?? FALLBACK_WIND.preset,
      seed: wind?.seed ?? FALLBACK_WIND.seed,
      baseDirectionDeg:
        wind?.baseDirectionDeg ?? FALLBACK_WIND.baseDirectionDeg,
      directionMode: wind?.directionMode ?? FALLBACK_WIND.directionMode,
    };
  }

  private get sailing(): SailingDefinition {
    return this.publicConfig?.sailing ?? FALLBACK_SAILING;
  }

  private createEffects() {
    const effects = this.config.effects;
    this.foam = new Mesh(
      new RingGeometry(0.72, 1.05, 24),
      new MeshBasicMaterial({
        color: 0xd8f4e6,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    );
    this.foam.rotation.x = -Math.PI / 2;
    this.wake = new Mesh(
      new PlaneGeometry(2.4, 0.6),
      new MeshBasicMaterial({
        color: 0xb9e5e6,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      }),
    );
    this.wake.rotation.x = -Math.PI / 2;
    this.wake.position.z = -1.25;
    const sprayGeometry = new SphereGeometry(0.08, 6, 4);
    for (
      let index = 0;
      index < Math.min(effects.maximumParticles, 32);
      index++
    ) {
      const particle = new Mesh(
        sprayGeometry,
        new MeshBasicMaterial({
          color: 0xb9e5e6,
          transparent: true,
          opacity: 0.5,
          depthWrite: false,
        }),
      );
      particle.visible = false;
      this.spray.push(particle);
    }
    this.effects.add(this.foam, this.wake, ...this.spray);
    this.scene.add(this.effects);
  }

  private resize = () => {
    if (!this.renderer || this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  };

  private pointerDown = (event: PointerEvent) => {
    this.pointerId = event.pointerId;
    this.previousX = event.clientX;
    this.previousY = event.clientY;
    this.inactive = 0;
    this.element.setPointerCapture(event.pointerId);
  };

  private pointerMove = (event: PointerEvent) => {
    if (this.pointerId !== event.pointerId) return;
    this.angle -= (event.clientX - this.previousX) * 0.008;
    this.elevation = Math.max(
      0.18,
      Math.min(1.15, this.elevation + (event.clientY - this.previousY) * 0.006),
    );
    this.previousX = event.clientX;
    this.previousY = event.clientY;
    this.inactive = 0;
  };

  private pointerUp = (event: PointerEvent) => {
    if (this.pointerId === event.pointerId) this.pointerId = undefined;
  };

  private wheel = (event: WheelEvent) => {
    event.preventDefault();
    this.distance = Math.max(
      this.config.camera.minimumDistance,
      Math.min(
        this.config.camera.maximumDistance,
        this.distance + Math.sign(event.deltaY) * 0.7,
      ),
    );
    this.inactive = 0;
  };

  private visibilityChanged = () => {
    if (!document.hidden && !this.disposed && !this.frame)
      this.frame = requestAnimationFrame(this.render);
  };

  private contextLost = (event: Event) => {
    event.preventDefault();
    this.element.dispatchEvent(new Event("preview-failed", { bubbles: true }));
  };

  private render = (now: number) => {
    this.frame = 0;
    if (this.disposed || !this.renderer) return;
    const elapsed = this.lastFrame ? (now - this.lastFrame) / 1000 : 1 / 60;
    const frameRate = document.hidden
      ? this.config.performance.hiddenTabFps
      : this.reducedMotion
        ? this.config.performance.reducedMotionFps
        : this.config.performance.normalFps;
    if (this.lastFrame && elapsed < 1 / frameRate) {
      this.frame = requestAnimationFrame(this.render);
      return;
    }
    this.lastFrame = now;
    const dt = Math.min(0.1, Math.max(0, elapsed));
    this.simulationTime += dt;
    this.step(dt);
    this.inactive += dt;
    if (
      this.autoRotation &&
      this.inactive > 1.5 &&
      this.pointerId === undefined
    )
      this.angle += 0.0018;
    const target = this.cameraTarget;
    target.x = damp(
      target.x,
      this.menuFraming ? 0 : this.boat.x,
      this.config.camera.followResponse,
      dt,
    );
    target.y = damp(
      target.y,
      this.visualY +
        this.config.camera.targetHeight +
        (this.menuFraming ? 0.8 : 0) +
        this.visualPitch * this.config.camera.waveInfluence,
      this.config.camera.followResponse,
      dt,
    );
    target.z = damp(
      target.z,
      this.menuFraming ? 0 : this.boat.z,
      this.config.camera.followResponse,
      dt,
    );
    const viewTarget = this.renderTarget;
    const framing = this.menuFraming ? 1.5 : 0;
    viewTarget.set(
      target.x + Math.cos(this.angle) * framing,
      target.y,
      target.z - Math.sin(this.angle) * framing,
    );
    this.camera.position.set(
      viewTarget.x + Math.sin(this.angle) * this.distance,
      viewTarget.y + Math.sin(this.elevation) * this.distance * 0.42,
      viewTarget.z + Math.cos(this.angle) * this.distance,
    );
    this.camera.lookAt(viewTarget);
    this.renderer.render(this.scene, this.camera);
    this.frame = requestAnimationFrame(this.render);
  };

  private step(dt: number) {
    const blend =
      1 -
      Math.exp(
        -dt / Math.max(0.001, this.config.transitions.seaStateBlendSeconds),
      );
    this.oceanConfig = blendOceanConfig(
      this.oceanConfig,
      this.targetOceanConfig,
      blend,
    );
    this.ocean.setConfig(this.oceanConfig);
    const windTarget = calculateWindState(
      this.windDefinition,
      this.simulationTime,
    );
    this.wind = blendWindState(
      this.wind,
      windTarget,
      1 -
        Math.exp(
          -dt / Math.max(0.001, this.config.transitions.windBlendSeconds),
        ),
    );
    this.boat = simulateBoat(
      this.boat,
      { throttle: this.sailingDemo ? 1 : 0, steering: 0 },
      dt,
      this.config.previewWorldSize,
      this.oceanConfig,
      this.simulationTime,
      BOATS.BALANCED_SKIF,
      {
        rowing: this.publicConfig?.rowing ?? {
          enabled: true,
          staminaEnabled: false,
          forwardForce: 8,
          reverseForce: 4,
          maximumForwardSpeed: 15,
          maximumReverseSpeed: 6,
          forceFalloffStartSpeed: 8,
          forceAtMaximumSpeed: 0.25,
          steeringAssistance: 0,
          animationRate: 1,
        },
        sailing: this.sailing,
        wind: this.wind,
        boat: BOATS.BALANCED_SKIF.sailing,
        runtime: this.sailRuntime,
      },
    );
    this.sailRuntime = {
      ...this.sailRuntime,
      currentState: this.boat.sailState ?? this.sailRuntime.currentState,
      deployment: this.boat.sailDeployment ?? this.sailRuntime.deployment,
    };
    if (this.config.boat.anchoredMode) {
      const returnSpring =
        this.config.boat.returnSpring * (this.menuFraming ? 2.4 : 1);
      this.boat.x = damp(this.boat.x, 0, returnSpring, dt);
      this.boat.z = damp(this.boat.z, 0, returnSpring, dt);
      const distance = Math.hypot(this.boat.x, this.boat.z);
      const maximumDrift = this.menuFraming
        ? Math.min(0.8, this.config.boat.maximumDriftDistance)
        : this.config.boat.maximumDriftDistance;
      if (distance > maximumDrift) {
        const scale = maximumDrift / distance;
        this.boat.x *= scale;
        this.boat.z *= scale;
      }
    }
    const hull = sampleHullBuoyancy(
      this.boat.x,
      this.boat.y,
      this.boat.z,
      this.boat.yaw,
      this.simulationTime,
      this.oceanConfig,
      BOATS.BALANCED_SKIF.handling.buoyancy.samplePoints,
      BOATS.BALANCED_SKIF.handling.buoyancy.buoyancySpring,
      (this.config.boat.maximumPitchDegrees * Math.PI) / 180,
      (this.config.boat.maximumRollDegrees * Math.PI) / 180,
    );
    this.visualY = damp(
      this.visualY,
      this.boat.y,
      this.config.boat.verticalResponse,
      dt,
    );
    this.visualPitch = damp(
      this.visualPitch,
      Math.max(
        -(this.config.boat.maximumPitchDegrees * Math.PI) / 180,
        Math.min(
          (this.config.boat.maximumPitchDegrees * Math.PI) / 180,
          this.boat.pitch,
        ),
      ),
      this.config.boat.angularResponse,
      dt,
    );
    this.visualRoll = damp(
      this.visualRoll,
      Math.max(
        -(this.config.boat.maximumRollDegrees * Math.PI) / 180,
        Math.min(
          (this.config.boat.maximumRollDegrees * Math.PI) / 180,
          this.boat.roll,
        ),
      ),
      this.config.boat.angularResponse,
      dt,
    );
    Object.assign(this.playerState, {
      x: this.boat.x,
      y: this.visualY,
      z: this.boat.z,
      pitch: this.visualPitch,
      rotationY: this.boat.yaw,
      roll: this.visualRoll,
      sailState: this.sailRuntime.currentState,
      targetSailState: this.sailRuntime.targetState,
      sailDeployment: this.sailRuntime.deployment,
    });
    this.player.setState(this.playerState);
    this.player.setWind(this.wind);
    this.player.step(dt);
    this.updateEffects(hull.foamIntensity, dt);
  }

  private updateEffects(foamIntensity: number, dt: number) {
    const speed = Math.hypot(this.boat.velocityX, this.boat.velocityZ);
    this.foam.position.set(this.boat.x, this.boat.y - 0.52, this.boat.z);
    this.foam.scale.setScalar(0.75 + foamIntensity * 0.4 + speed * 0.02);
    (this.foam.material as MeshBasicMaterial).opacity = this.config.effects.foam
      ? 0.12 + foamIntensity * 0.28
      : 0;
    this.wake.position.set(this.boat.x, this.boat.y - 0.5, this.boat.z - 1.2);
    this.wake.scale.set(0.6 + speed * 0.07, 0.8 + speed * 0.05, 1);
    (this.wake.material as MeshBasicMaterial).opacity = this.config.effects.wake
      ? Math.min(0.34, speed * 0.025)
      : 0;
    const active = this.config.effects.spray
      ? Math.min(this.spray.length, Math.floor(speed * 2.2))
      : 0;
    for (const [index, particle] of this.spray.entries()) {
      particle.visible = index < active;
      if (!particle.visible) continue;
      const side = index % 2 ? 1 : -1;
      const phase = this.simulationTime * (2.4 + index * 0.13) + index;
      particle.position.set(
        this.boat.x + side * (0.5 + (index % 3) * 0.14),
        this.boat.y + 0.05 + Math.abs(Math.sin(phase)) * 0.42,
        this.boat.z + 1.35 - (index % 4) * 0.3,
      );
      particle.scale.setScalar(0.55 + Math.abs(Math.sin(phase)) * 0.7);
    }
    void dt;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    window.removeEventListener("resize", this.resize);
    document.removeEventListener("visibilitychange", this.visibilityChanged);
    this.element.removeEventListener("webglcontextlost", this.contextLost);
    this.element.removeEventListener("pointerdown", this.pointerDown);
    this.element.removeEventListener("pointermove", this.pointerMove);
    this.element.removeEventListener("pointerup", this.pointerUp);
    this.element.removeEventListener("pointercancel", this.pointerUp);
    this.element.removeEventListener("wheel", this.wheel);
    if (!this.failed) {
      this.player.dispose();
      this.ocean.dispose();
      disposeObject(this.scene);
      this.renderer?.dispose();
    }
    this.element.remove();
  }
}
