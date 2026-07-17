import {
  DEFAULT_PLAYER_LOADOUT,
  sanitizePlayerLoadout,
  type PlayerLoadoutSelection,
} from "@game/protocol";

export interface GraphicsSettings {
  waterQuality: "LOW" | "MEDIUM" | "HIGH";
  waterNormalLayers: 1 | 2;
  crestFoamEnabled: boolean;
  shorelineFoamEnabled: boolean;
  causticsEnabled: boolean;
  shadowsEnabled: boolean;
  shadowQuality: "LOW" | "MEDIUM" | "HIGH";
  environmentQuality: "LOW" | "MEDIUM" | "HIGH";
  effectsQuality: "LOW" | "MEDIUM" | "HIGH";
  maxPixelRatio: 1 | 1.5 | 2;
}

export interface AudioSettings {
  masterVolume: number;
  musicVolume: number;
  ambienceVolume: number;
  effectsVolume: number;
  uiVolume: number;
  muted: boolean;
}

export interface MinimapSettings {
  zoom: number;
  orientation: "NORTH_UP" | "HEADING_UP";
  mode: "PLAYER_CENTERED" | "FULL_ARENA";
  opacity: number;
  showLabels: boolean;
  showCannonArc: boolean;
}

export interface AccessibilitySettings {
  reducedMotion: boolean;
  highContrast: boolean;
  colorblindMarkers: boolean;
  cameraShake: number;
}

export interface MobileControlSettings {
  layout: "STANDARD" | "LEFT_HANDED";
  uiScale: number;
  opacity: number;
  aimSensitivity: number;
  hapticsEnabled: boolean;
  autoFullscreen: boolean;
}

export interface LocalPlayerProfile {
  version: 4;
  displayName: string;
  loadout: PlayerLoadoutSelection;
  graphicsSettings: GraphicsSettings;
  audioSettings: AudioSettings;
  minimapSettings: MinimapSettings;
  accessibilitySettings: AccessibilitySettings;
  mobileControls: MobileControlSettings;
}

const KEY = "tidefire:player-profile:v4";
const LEGACY_KEYS = [
  "tidefire:player-profile:v3",
  "tidefire:player-profile:v2",
  "naval-arena:player-profile:v1",
];
export const DEFAULT_GRAPHICS_SETTINGS: GraphicsSettings = {
  waterQuality: "MEDIUM",
  waterNormalLayers: 2,
  crestFoamEnabled: true,
  shorelineFoamEnabled: true,
  causticsEnabled: true,
  shadowsEnabled: true,
  shadowQuality: "MEDIUM",
  environmentQuality: "MEDIUM",
  effectsQuality: "MEDIUM",
  maxPixelRatio: 2,
};
export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  masterVolume: 1,
  musicVolume: 0.7,
  ambienceVolume: 0.85,
  effectsVolume: 1,
  uiVolume: 1,
  muted: false,
};
export const DEFAULT_MINIMAP_SETTINGS: MinimapSettings = {
  zoom: 1,
  orientation: "HEADING_UP",
  mode: "PLAYER_CENTERED",
  opacity: 0.9,
  showLabels: true,
  showCannonArc: true,
};
export const DEFAULT_ACCESSIBILITY_SETTINGS: AccessibilitySettings = {
  reducedMotion: false,
  highContrast: false,
  colorblindMarkers: false,
  cameraShake: 0.7,
};
export const DEFAULT_MOBILE_CONTROLS: MobileControlSettings = {
  layout: "STANDARD",
  uiScale: 1,
  opacity: 0.82,
  aimSensitivity: 1,
  hapticsEnabled: true,
  autoFullscreen: true,
};

export const defaultPlayerProfile = (): LocalPlayerProfile => ({
  version: 4,
  displayName: "",
  loadout: structuredClone(DEFAULT_PLAYER_LOADOUT),
  graphicsSettings: { ...DEFAULT_GRAPHICS_SETTINGS },
  audioSettings: { ...DEFAULT_AUDIO_SETTINGS },
  minimapSettings: { ...DEFAULT_MINIMAP_SETTINGS },
  accessibilitySettings: { ...DEFAULT_ACCESSIBILITY_SETTINGS },
  mobileControls: { ...DEFAULT_MOBILE_CONTROLS },
});

export function parsePlayerProfile(raw: unknown): LocalPlayerProfile {
  const defaults = defaultPlayerProfile();
  if (
    !record(raw) ||
    (raw.version !== 1 &&
      raw.version !== 2 &&
      raw.version !== 3 &&
      raw.version !== 4)
  )
    return defaults;
  const loadout = sanitizePlayerLoadout(raw.loadout).loadout;
  const graphics = record(raw.graphicsSettings) ? raw.graphicsSettings : {};
  const audio = record(raw.audioSettings) ? raw.audioSettings : {};
  const minimap = record(raw.minimapSettings) ? raw.minimapSettings : {};
  const accessibility = record(raw.accessibilitySettings)
    ? raw.accessibilitySettings
    : {};
  const mobile = record(raw.mobileControls) ? raw.mobileControls : {};
  return {
    version: 4,
    displayName:
      typeof raw.displayName === "string" ? raw.displayName.slice(0, 20) : "",
    loadout,
    graphicsSettings: {
      ...defaults.graphicsSettings,
      waterQuality: quality(
        graphics.waterQuality,
        defaults.graphicsSettings.waterQuality,
      ),
      shadowQuality: quality(
        graphics.shadowQuality,
        defaults.graphicsSettings.shadowQuality,
      ),
      environmentQuality: quality(
        graphics.environmentQuality,
        defaults.graphicsSettings.environmentQuality,
      ),
      effectsQuality: quality(
        graphics.effectsQuality,
        defaults.graphicsSettings.effectsQuality,
      ),
      waterNormalLayers: graphics.waterNormalLayers === 1 ? 1 : 2,
      crestFoamEnabled: boolean(graphics.crestFoamEnabled, true),
      shorelineFoamEnabled: boolean(graphics.shorelineFoamEnabled, true),
      causticsEnabled: boolean(graphics.causticsEnabled, true),
      shadowsEnabled: boolean(graphics.shadowsEnabled, true),
      maxPixelRatio:
        graphics.maxPixelRatio === 1
          ? 1
          : graphics.maxPixelRatio === 1.5
            ? 1.5
            : 2,
    },
    audioSettings: {
      masterVolume: unit(audio.masterVolume, 1),
      musicVolume: unit(audio.musicVolume, 0.7),
      ambienceVolume: unit(audio.ambienceVolume, 0.85),
      effectsVolume: unit(audio.effectsVolume, 1),
      uiVolume: unit(audio.uiVolume, 1),
      muted: boolean(audio.muted, false),
    },
    minimapSettings: {
      zoom: clamp(number(minimap.zoom, 1), 0.6, 2.5),
      orientation:
        minimap.orientation === "NORTH_UP" ? "NORTH_UP" : "HEADING_UP",
      mode: minimap.mode === "FULL_ARENA" ? "FULL_ARENA" : "PLAYER_CENTERED",
      opacity: clamp(number(minimap.opacity, 0.9), 0.45, 1),
      showLabels: boolean(minimap.showLabels, true),
      showCannonArc: boolean(minimap.showCannonArc, true),
    },
    accessibilitySettings: {
      reducedMotion: boolean(accessibility.reducedMotion, false),
      highContrast: boolean(accessibility.highContrast, false),
      colorblindMarkers: boolean(accessibility.colorblindMarkers, false),
      cameraShake: unit(accessibility.cameraShake, 0.7),
    },
    mobileControls: {
      layout: mobile.layout === "LEFT_HANDED" ? "LEFT_HANDED" : "STANDARD",
      uiScale: clamp(number(mobile.uiScale, 1), 0.85, 1.25),
      opacity: clamp(number(mobile.opacity, 0.82), 0.45, 1),
      aimSensitivity: clamp(number(mobile.aimSensitivity, 1), 0.5, 1.5),
      hapticsEnabled: boolean(mobile.hapticsEnabled, true),
      autoFullscreen: boolean(mobile.autoFullscreen, true),
    },
  };
}

export function loadPlayerProfile(): LocalPlayerProfile {
  try {
    const raw =
      localStorage.getItem(KEY) ??
      LEGACY_KEYS.map((key) => localStorage.getItem(key)).find(Boolean);
    return parsePlayerProfile(JSON.parse(raw ?? "null"));
  } catch {
    return defaultPlayerProfile();
  }
}

export function savePlayerProfile(profile: LocalPlayerProfile): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(parsePlayerProfile(profile)));
    LEGACY_KEYS.forEach((key) => localStorage.removeItem(key));
    return true;
  } catch {
    return false;
  }
}

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;
const number = (value: unknown, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;
const boolean = (value: unknown, fallback: boolean) =>
  typeof value === "boolean" ? value : fallback;
const clamp = (value: number, minimum: number, maximum: number) =>
  Math.max(minimum, Math.min(maximum, value));
const unit = (value: unknown, fallback: number) =>
  clamp(number(value, fallback), 0, 1);
const quality = <T extends "LOW" | "MEDIUM" | "HIGH">(
  value: unknown,
  fallback: T,
): T =>
  value === "LOW" || value === "MEDIUM" || value === "HIGH"
    ? (value as T)
    : fallback;
