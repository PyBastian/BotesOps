export interface AudioAssetDefinition {
  id: string;
  url: string;
  volume: number;
  spatial: boolean;
  maxDistance?: number;
}

export const audioAssets: Record<string, AudioAssetDefinition> = {
  "ui-hover": {
    id: "ui-hover",
    url: "/assets/audio/rollover1.ogg",
    volume: 0.28,
    spatial: false,
  },
  "ui-click": {
    id: "ui-click",
    url: "/assets/audio/mouseclick1.ogg",
    volume: 0.42,
    spatial: false,
  },
  "room-success": {
    id: "room-success",
    url: "/assets/audio/confirmation_001.ogg",
    volume: 0.5,
    spatial: false,
  },
  "room-error": {
    id: "room-error",
    url: "/assets/audio/error_001.ogg",
    volume: 0.45,
    spatial: false,
  },
  "cannon-support": {
    id: "cannon-support",
    url: "/assets/audio/impactMetal_medium_001.ogg",
    volume: 0.48,
    spatial: true,
    maxDistance: 90,
  },
  "water-impact": {
    id: "water-impact",
    url: "/assets/audio/impactWood_medium_001.ogg",
    volume: 0.4,
    spatial: true,
    maxDistance: 70,
  },
  "heavy-impact": {
    id: "heavy-impact",
    url: "/assets/audio/impactWood_heavy_004.ogg",
    volume: 0.55,
    spatial: true,
    maxDistance: 100,
  },
};
