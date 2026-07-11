import {
  DEFAULT_PLAYER_LOADOUT,
  isValidPlayerLoadout,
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
  effectsVolume: number;
  uiVolume: number;
  muted: boolean;
}

export interface LocalPlayerProfile {
  version: 1;
  displayName: string;
  loadout: PlayerLoadoutSelection;
  graphicsSettings: GraphicsSettings;
  audioSettings: AudioSettings;
}

const KEY = "naval-arena:player-profile:v1";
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
  effectsVolume: 1,
  uiVolume: 1,
  muted: false,
};

export const defaultPlayerProfile = (): LocalPlayerProfile => ({
  version: 1,
  displayName: "",
  loadout: structuredClone(DEFAULT_PLAYER_LOADOUT),
  graphicsSettings: { ...DEFAULT_GRAPHICS_SETTINGS },
  audioSettings: { ...DEFAULT_AUDIO_SETTINGS },
});

export function loadPlayerProfile(): LocalPlayerProfile {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<LocalPlayerProfile> | null;
    if (!raw || raw.version !== 1 || !isValidPlayerLoadout(raw.loadout)) return defaultPlayerProfile();
    return {
      ...defaultPlayerProfile(),
      ...raw,
      displayName: typeof raw.displayName === "string" ? raw.displayName.slice(0, 20) : "",
      loadout: raw.loadout,
      graphicsSettings: { ...DEFAULT_GRAPHICS_SETTINGS, ...raw.graphicsSettings },
      audioSettings: { ...DEFAULT_AUDIO_SETTINGS, ...raw.audioSettings },
    };
  } catch {
    return defaultPlayerProfile();
  }
}

export function savePlayerProfile(profile: LocalPlayerProfile) {
  localStorage.setItem(KEY, JSON.stringify(profile));
}
