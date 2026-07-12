export interface PublicColorDefinition {
  id: string;
  displayName: string;
  value: number;
}

export interface PublicOptionDefinition {
  id: string;
  displayName: string;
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
      targetGeometrySegments: number;
    };
  };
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
  audio: Record<string, unknown>;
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
