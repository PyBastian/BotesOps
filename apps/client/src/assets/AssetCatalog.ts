export interface ModelAssetDefinition {
  id: string;
  type: "model";
  url: string;
  sourcePack: string;
  license: "CC0";
  scale: number;
  rotation: { x: number; y: number; z: number };
  castShadow: boolean;
  receiveShadow: boolean;
}

export const assetCatalog = {
  "boat-speed-a": {
    id: "boat-speed-a",
    type: "model",
    url: "/assets/models/boat/boat-speed-a.glb",
    sourcePack: "Kenney Watercraft Kit",
    license: "CC0",
    scale: 1.15,
    rotation: { x: 0, y: 0, z: 0 },
    castShadow: true,
    receiveShadow: true,
  },
  cannon: {
    id: "cannon",
    type: "model",
    url: "/assets/models/pirate/cannon.glb",
    sourcePack: "Kenney Pirate Kit",
    license: "CC0",
    scale: 0.72,
    rotation: { x: 0, y: 0, z: 0 },
    castShadow: true,
    receiveShadow: true,
  },
  "island-rock": {
    id: "island-rock",
    type: "model",
    url: "/assets/models/pirate/rocks-a.glb",
    sourcePack: "Kenney Pirate Kit",
    license: "CC0",
    scale: 0.6,
    rotation: { x: 0, y: 0, z: 0 },
    castShadow: true,
    receiveShadow: true,
  },
  "island-palm": {
    id: "island-palm",
    type: "model",
    url: "/assets/models/pirate/palm-detailed-bend.glb",
    sourcePack: "Kenney Pirate Kit",
    license: "CC0",
    scale: 0.72,
    rotation: { x: 0, y: 0, z: 0 },
    castShadow: true,
    receiveShadow: true,
  },
} as const satisfies Record<string, ModelAssetDefinition>;

export type AssetId = keyof typeof assetCatalog;

export interface BoatVisualDefinition {
  modelAssetId: AssetId;
  visualScale: number;
  modelForwardAxis: "+Z" | "-Z" | "+X" | "-X";
  waterlineOffset: number;
  cannonMountOffset: { x: number; y: number; z: number };
}

export const boatVisuals = {
  BALANCED_SKIF: {
    modelAssetId: "boat-speed-a",
    visualScale: 1,
    modelForwardAxis: "+Z",
    waterlineOffset: -0.28,
    cannonMountOffset: { x: 0, y: 0.55, z: 0.12 },
  },
} satisfies Record<string, BoatVisualDefinition>;
