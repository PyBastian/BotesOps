export type AssetPriority = "CRITICAL" | "VISIBLE_SOON" | "DEFERRED";
export type AssetQualityTier = "ALL" | "MEDIUM" | "HIGH";
export type AssetBundle =
  | "menu"
  | "player-boat"
  | "combat"
  | "environment-decoration"
  | "workshop";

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
  required: boolean;
  fallback: "procedural-boat" | "procedural-cannon" | null;
  priority: AssetPriority;
  qualityTier: AssetQualityTier;
  supportsLod: boolean;
  supportsInstancing: boolean;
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
    required: true,
    fallback: "procedural-boat",
    priority: "CRITICAL",
    qualityTier: "ALL",
    supportsLod: false,
    supportsInstancing: false,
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
    required: true,
    fallback: "procedural-cannon",
    priority: "CRITICAL",
    qualityTier: "ALL",
    supportsLod: false,
    supportsInstancing: false,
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
    required: false,
    fallback: null,
    priority: "DEFERRED",
    qualityTier: "MEDIUM",
    supportsLod: true,
    supportsInstancing: true,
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
    required: false,
    fallback: null,
    priority: "DEFERRED",
    qualityTier: "HIGH",
    supportsLod: true,
    supportsInstancing: true,
  },
} as const satisfies Record<string, ModelAssetDefinition>;

export type AssetId = keyof typeof assetCatalog;

export const assetBundles = {
  menu: [] as AssetId[],
  "player-boat": ["boat-speed-a"],
  combat: ["cannon"],
  "environment-decoration": ["island-rock", "island-palm"],
  workshop: ["boat-speed-a", "cannon"],
} satisfies Record<AssetBundle, AssetId[]>;

export const fallbackForAsset = (id: AssetId) => assetCatalog[id].fallback;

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
