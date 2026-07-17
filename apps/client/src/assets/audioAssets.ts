export interface AudioLayerDefinition {
  url: string;
  volume: number;
  delayMs?: number;
  pitchOffset?: number;
}

export interface AudioAssetDefinition {
  id: string;
  url: string;
  volume: number;
  spatial: boolean;
  maxDistance?: number;
  concurrency?: number;
  pitchVariation?: number;
  volumeVariation?: number;
  layers?: AudioLayerDefinition[];
  sourcePack:
    | "Kenney UI Audio"
    | "Kenney Interface Sounds"
    | "Kenney Impact Sounds";
  license: "CC0";
}

const licensed = <T extends Omit<AudioAssetDefinition, "license">>(value: T) =>
  ({ ...value, license: "CC0" }) satisfies AudioAssetDefinition;

export const audioAssets: Record<string, AudioAssetDefinition> = {
  "ui-hover": licensed({
    id: "ui-hover",
    url: "/assets/audio/rollover1.ogg",
    volume: 0.28,
    spatial: false,
    concurrency: 2,
    pitchVariation: 0.025,
    sourcePack: "Kenney UI Audio",
  }),
  "ui-click": licensed({
    id: "ui-click",
    url: "/assets/audio/mouseclick1.ogg",
    volume: 0.42,
    spatial: false,
    concurrency: 3,
    pitchVariation: 0.02,
    sourcePack: "Kenney UI Audio",
  }),
  "room-success": licensed({
    id: "room-success",
    url: "/assets/audio/confirmation_001.ogg",
    volume: 0.5,
    spatial: false,
    concurrency: 2,
    sourcePack: "Kenney Interface Sounds",
  }),
  "room-error": licensed({
    id: "room-error",
    url: "/assets/audio/error_001.ogg",
    volume: 0.45,
    spatial: false,
    concurrency: 2,
    sourcePack: "Kenney Interface Sounds",
  }),
  "upload-success": licensed({
    id: "upload-success",
    url: "/assets/audio/confirmation_001.ogg",
    volume: 0.46,
    spatial: false,
    concurrency: 2,
    pitchVariation: 0.018,
    sourcePack: "Kenney Interface Sounds",
  }),
  "upload-error": licensed({
    id: "upload-error",
    url: "/assets/audio/error_001.ogg",
    volume: 0.5,
    spatial: false,
    concurrency: 2,
    sourcePack: "Kenney Interface Sounds",
  }),
  "cannon-charge": licensed({
    id: "cannon-charge",
    url: "/assets/audio/rollover1.ogg",
    volume: 0.2,
    spatial: false,
    concurrency: 3,
    pitchVariation: 0.08,
    sourcePack: "Kenney UI Audio",
  }),
  "shot-rejected": licensed({
    id: "shot-rejected",
    url: "/assets/audio/error_001.ogg",
    volume: 0.32,
    spatial: false,
    concurrency: 2,
    pitchVariation: 0.04,
    sourcePack: "Kenney Interface Sounds",
  }),
  "sail-deploy": licensed({
    id: "sail-deploy",
    url: "/assets/audio/rollover1.ogg",
    volume: 0.24,
    spatial: true,
    maxDistance: 28,
    concurrency: 3,
    pitchVariation: 0.12,
    sourcePack: "Kenney UI Audio",
  }),
  "target-hit": licensed({
    id: "target-hit",
    url: "/assets/audio/impactMetal_medium_001.ogg",
    volume: 0.48,
    spatial: true,
    maxDistance: 100,
    concurrency: 5,
    pitchVariation: 0.12,
    volumeVariation: 0.08,
    sourcePack: "Kenney Impact Sounds",
    layers: [
      {
        url: "/assets/audio/confirmation_001.ogg",
        volume: 0.22,
        delayMs: 45,
        pitchOffset: 0.16,
      },
    ],
  }),
  "powerup-collect": licensed({
    id: "powerup-collect",
    url: "/assets/audio/confirmation_001.ogg",
    volume: 0.62,
    spatial: true,
    maxDistance: 70,
    concurrency: 4,
    pitchVariation: 0.09,
    sourcePack: "Kenney Interface Sounds",
    layers: [
      {
        url: "/assets/audio/impactMetal_medium_001.ogg",
        volume: 0.18,
        delayMs: 30,
        pitchOffset: 0.24,
      },
    ],
  }),
  "cannon-support": licensed({
    id: "cannon-support",
    url: "/assets/audio/impactWood_heavy_004.ogg",
    volume: 0.66,
    spatial: true,
    maxDistance: 120,
    concurrency: 5,
    pitchVariation: 0.045,
    volumeVariation: 0.07,
    sourcePack: "Kenney Impact Sounds",
    layers: [
      {
        url: "/assets/audio/impactMetal_medium_001.ogg",
        volume: 0.72,
        pitchOffset: 0.06,
      },
      {
        url: "/assets/audio/mouseclick1.ogg",
        volume: 0.16,
        delayMs: 18,
        pitchOffset: -0.08,
      },
      {
        url: "/assets/audio/impactWood_medium_001.ogg",
        volume: 0.3,
        delayMs: 75,
        pitchOffset: -0.12,
      },
    ],
  }),
  "water-impact": licensed({
    id: "water-impact",
    url: "/assets/audio/impactWood_medium_001.ogg",
    volume: 0.42,
    spatial: true,
    maxDistance: 80,
    concurrency: 7,
    pitchVariation: 0.09,
    volumeVariation: 0.1,
    sourcePack: "Kenney Impact Sounds",
  }),
  "sand-impact": licensed({
    id: "sand-impact",
    url: "/assets/audio/impactWood_medium_001.ogg",
    volume: 0.34,
    spatial: true,
    maxDistance: 70,
    concurrency: 6,
    pitchVariation: 0.13,
    sourcePack: "Kenney Impact Sounds",
  }),
  "rock-impact": licensed({
    id: "rock-impact",
    url: "/assets/audio/impactMetal_medium_001.ogg",
    volume: 0.48,
    spatial: true,
    maxDistance: 100,
    concurrency: 6,
    pitchVariation: 0.08,
    sourcePack: "Kenney Impact Sounds",
    layers: [
      {
        url: "/assets/audio/impactWood_medium_001.ogg",
        volume: 0.35,
        delayMs: 24,
      },
    ],
  }),
  "wood-impact": licensed({
    id: "wood-impact",
    url: "/assets/audio/impactWood_heavy_004.ogg",
    volume: 0.58,
    spatial: true,
    maxDistance: 105,
    concurrency: 6,
    pitchVariation: 0.1,
    volumeVariation: 0.08,
    sourcePack: "Kenney Impact Sounds",
  }),
  "heavy-impact": licensed({
    id: "heavy-impact",
    url: "/assets/audio/impactWood_heavy_004.ogg",
    volume: 0.56,
    spatial: true,
    maxDistance: 110,
    concurrency: 6,
    pitchVariation: 0.08,
    volumeVariation: 0.07,
    sourcePack: "Kenney Impact Sounds",
  }),
  "explosive-hit": licensed({
    id: "explosive-hit",
    url: "/assets/audio/impactWood_heavy_004.ogg",
    volume: 0.72,
    spatial: true,
    maxDistance: 145,
    concurrency: 4,
    pitchVariation: 0.05,
    sourcePack: "Kenney Impact Sounds",
    layers: [
      {
        url: "/assets/audio/impactMetal_medium_001.ogg",
        volume: 0.58,
        pitchOffset: -0.1,
      },
      {
        url: "/assets/audio/impactWood_medium_001.ogg",
        volume: 0.4,
        delayMs: 90,
        pitchOffset: -0.16,
      },
    ],
  }),
  "sail-flutter": licensed({
    id: "sail-flutter",
    url: "/assets/audio/rollover1.ogg",
    volume: 0.16,
    spatial: true,
    maxDistance: 28,
    concurrency: 2,
    pitchVariation: 0.16,
    sourcePack: "Kenney UI Audio",
  }),
  "rope-strain": licensed({
    id: "rope-strain",
    url: "/assets/audio/mouseclick1.ogg",
    volume: 0.18,
    spatial: true,
    maxDistance: 24,
    concurrency: 2,
    pitchVariation: 0.12,
    sourcePack: "Kenney UI Audio",
  }),
  "wave-hull": licensed({
    id: "wave-hull",
    url: "/assets/audio/impactWood_medium_001.ogg",
    volume: 0.24,
    spatial: true,
    maxDistance: 32,
    concurrency: 3,
    pitchVariation: 0.16,
    volumeVariation: 0.12,
    sourcePack: "Kenney Impact Sounds",
  }),
  "strong-wind": licensed({
    id: "strong-wind",
    url: "/assets/audio/rollover1.ogg",
    volume: 0.12,
    spatial: false,
    concurrency: 2,
    pitchVariation: 0.2,
    volumeVariation: 0.12,
    sourcePack: "Kenney UI Audio",
  }),
  rowing: licensed({
    id: "rowing",
    url: "/assets/audio/impactWood_medium_001.ogg",
    volume: 0.13,
    spatial: true,
    maxDistance: 24,
    concurrency: 2,
    pitchVariation: 0.18,
    sourcePack: "Kenney Impact Sounds",
  }),
};
