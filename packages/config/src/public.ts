export interface PublicColorDefinition {
  id: string;
  displayName: string;
  value: number;
}

export interface PublicOptionDefinition {
  id: string;
  displayName: string;
}

export interface EnvironmentVisualConfig {
  boundaryCoastlineWidth: number;
  coastlineVariation: number;
  beachWidth: number;
  wetSandWidth: number;
  shallowWaterWidth: number;
  outerLandHeight: number;
  atmosphericFadeDistance: number;
  islandHeightScale: number;
  islandSlope: number;
  terrainNoise: number;
  vegetationDensity: number;
  rockDensity: number;
}

export interface SkyConfig {
  zenithColor: string;
  horizonColor: string;
  sunColor: string;
  sunElevation: number;
  sunDiskDegrees: number;
  sunHaloDegrees: number;
  sunDiskStrength: number;
  sunHaloStrength: number;
  cloudCoverage: number;
  cloudSpeed: number;
  cloudScale: number;
  cloudShadowStrength: number;
  stormMultiplier: number;
}

export interface BoatVisualConfig {
  scale: number;
  waterlineOffset: number;
  wakeStrength: number;
  sprayStrength: number;
  sailBillow: number;
  sailFlutter: number;
  sailLuff: number;
  boomLimitDegrees: number;
  clothSubdivisions: number;
}

export interface MenuPreviewConfig {
  enabled: boolean;
  renderScale: number;
  maximumPixelRatio: number;
  oceanResolution: number;
  previewWorldSize: number;
  oceanSeed: number;
  boat: {
    anchoredMode: boolean;
    maximumDriftDistance: number;
    returnSpring: number;
    verticalResponse: number;
    angularResponse: number;
    maximumPitchDegrees: number;
    maximumRollDegrees: number;
  };
  camera: {
    minimumDistance: number;
    maximumDistance: number;
    defaultDistance: number;
    targetHeight: number;
    followResponse: number;
    waveInfluence: number;
  };
  transitions: {
    seaStateBlendSeconds: number;
    windBlendSeconds: number;
    sailBlendSeconds: number;
  };
  effects: {
    foam: boolean;
    spray: boolean;
    wake: boolean;
    maximumParticles: number;
  };
  performance: {
    hiddenTabFps: number;
    reducedMotionFps: number;
    normalFps: number;
  };
}

import type {
  RuntimeAmmunitionDefinition,
  RuntimeBoatDefinition,
  RuntimeRowingDefinition,
  RuntimeSailingDefinition,
  RuntimeWeaponDefinition,
  RuntimeWindDefinition,
} from "./index.js";

export interface PublicGameConfig {
  gameVersion: string;
  protocolVersion: number;
  features: {
    customization: boolean;
    sailing: boolean;
    wind: boolean;
    rowing: boolean;
    darkFantasyUi: boolean;
    sailCustomization: boolean;
    advancedWaterVisuals: boolean;
    spatialAudio: boolean;
  };
  networking: {
    inputSendRateHz: number;
    aimSendRateHz: number;
    interpolationDelayMs: number;
  };
  environment: EnvironmentVisualConfig;
  map: {
    minimumSize: number;
    maximumSize: number;
    presets: Record<string, { size: number; islandCoverage: number }>;
  };
  ocean: {
    seaStates: Record<
      string,
      {
        turbulence: number;
        amplitudeMultiplier: number;
        speedMultiplier: number;
      }
    >;
    physics: {
      seaLevel: number;
      components: Array<{
        directionX: number;
        directionZ: number;
        amplitude: number;
        wavelength: number;
        speed: number;
        steepness: number;
        phase: number;
      }>;
    };
    visual: {
      deepColor: string;
      shallowColor: string;
      horizonColor: string;
      absorption: number;
      transparency: number;
      fresnelStrength: number;
      refractionStrength: number;
      sunReflection: number;
      crestFoam: number;
      shorelineFoam: number;
      causticIntensity: number;
      seabedDepth: number;
      seabedShallowColor: string;
      seabedDeepColor: string;
      targetGeometrySegments: number;
    };
  };
  sky: SkyConfig;
  boatVisual: BoatVisualConfig;
  menuPreview: MenuPreviewConfig;
  wind: RuntimeWindDefinition;
  sailing: RuntimeSailingDefinition;
  rowing: RuntimeRowingDefinition;
  boats: {
    defaultDefinitionId: string;
    definitions: Record<string, RuntimeBoatDefinition>;
  };
  weapons: {
    defaultWeaponId: string;
    definitions: Record<string, RuntimeWeaponDefinition>;
  };
  ammunition: {
    defaultAmmunitionId: string;
    definitions: Record<string, RuntimeAmmunitionDefinition>;
  };
  rendering: {
    targetFps: number;
    minimumAcceptableFps: number;
    dynamicQuality: boolean;
    sampleWindowSeconds: number;
    qualityCooldownSeconds: number;
    defaultQuality: string;
    performanceOverlay: {
      enabled: boolean;
      updateIntervalMs: number;
      smoothingFactor: number;
      showFps: boolean;
      showFrameTime: boolean;
      showRtt: boolean;
    };
    qualityPresets: Record<
      string,
      {
        pixelRatio: number;
        shadows: boolean;
        effects: boolean;
        caustics: boolean;
        waterSegments: number;
        crestFoam: boolean;
      }
    >;
  };
  collisions: {
    cameraShakeMultiplier: number;
  };
  audio: {
    enabled: boolean;
    masterVolume: number;
    effectsVolume: number;
    uiVolume: number;
    spatialAudio: boolean;
    pitchVariation: number;
    volumeVariation: number;
    maximumSimultaneousSounds: number;
    spatialAttenuation: number;
  };
  workshop: {
    enableCustomColors: boolean;
    enableCustomSailUpload: boolean;
    allowedFileFormats: Array<"image/png" | "image/jpeg" | "image/webp">;
    maximumSourceBytes: number;
    maximumProcessedBytes: number;
    maximumDimensions: number;
    outputDimensions: number;
    thumbnailDimensions: number;
    availableFitModes: Array<"COVER" | "CONTAIN" | "STRETCH" | "CENTER_CROP">;
    recentColorCount: number;
    enableEyedropper: boolean;
  };
  uploadServer: {
    uploadRateLimit: number;
    uploadRateWindowSeconds: number;
    uploadCountLimit: number;
    assetExpirySeconds: number;
    temporaryStorageCapBytes: number;
    maximumConcurrentProcessing: number;
    cleanupIntervalSeconds: number;
  };
  combat: {
    trajectorySegments: number;
    trajectoryAnimationSpeed: number;
    chargeIndicatorSize: number;
    chargeIndicatorPosition: { x: number; y: number; z: number };
    cameraKick: number;
    shakeStrength: number;
    particleCounts: Record<string, number>;
    trailLifetime: number;
    explosionIntensity: number;
  };
  ui: Record<string, unknown>;
  customization: {
    hullColors: PublicColorDefinition[];
    secondaryColors: PublicColorDefinition[];
    trimColors: PublicColorDefinition[];
    hullPatterns: PublicOptionDefinition[];
    emblems: PublicOptionDefinition[];
    weaponFinishes: Array<
      PublicColorDefinition & {
        roughness: number;
        metalness: number;
        envMapIntensity: number;
      }
    >;
    sailColors: PublicColorDefinition[];
    sailPatterns: PublicOptionDefinition[];
    sailEmblems: PublicOptionDefinition[];
    ropeColors: PublicColorDefinition[];
  };
}

export interface PublicConfigResponse {
  configVersion: number;
  gameVersion: string;
  protocolVersion: number;
  checksum: string;
  config: PublicGameConfig;
}
