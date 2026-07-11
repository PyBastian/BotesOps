export interface ModelAssetDefinition {
  id: string;
  url: string;
  scale: number;
  rotation: { x: number; y: number; z: number };
  castShadow: boolean;
  receiveShadow: boolean;
  preload: boolean;
}

export interface BoatVisualDefinition {
  modelAssetId: string;
  visualScale: number;
  modelForwardAxis: "+Z" | "-Z" | "+X" | "-X";
  waterlineOffset: number;
  cannonMountOffset: { x: number; y: number; z: number };
}

export const modelAssets: Record<string, ModelAssetDefinition> = {
  "boat-speed-a": {
    id: "boat-speed-a",
    url: "/assets/models/boat/boat-speed-a.glb",
    scale: 1.15,
    rotation: { x: 0, y: 0, z: 0 },
    castShadow: true,
    receiveShadow: true,
    preload: true,
  },
  cannon: {
    id: "cannon",
    url: "/assets/models/pirate/cannon.glb",
    scale: 0.72,
    rotation: { x: 0, y: 0, z: 0 },
    castShadow: true,
    receiveShadow: true,
    preload: true,
  },
  "island-rock": {
    id: "island-rock",
    url: "/assets/models/pirate/rocks-a.glb",
    scale: 0.6,
    rotation: { x: 0, y: 0, z: 0 },
    castShadow: true,
    receiveShadow: true,
    preload: false,
  },
  "island-palm": {
    id: "island-palm",
    url: "/assets/models/pirate/palm-detailed-bend.glb",
    scale: 0.72,
    rotation: { x: 0, y: 0, z: 0 },
    castShadow: true,
    receiveShadow: true,
    preload: false,
  },
};

export const boatVisuals = {
  BALANCED_SKIF: {
    modelAssetId: "boat-speed-a",
    visualScale: 1,
    modelForwardAxis: "+Z",
    waterlineOffset: -0.28,
    cannonMountOffset: { x: 0, y: 0.55, z: 0.12 },
  },
} satisfies Record<string, BoatVisualDefinition>;
