export interface BoatMaterialProfile {
  id: string;
  roughness: number;
  metalness: number;
  envMapIntensity: number;
  detailNormalScale: number;
  detailTextureRepeat: number;
  colorizable: boolean;
  receivesDamageOverlay: boolean;
}

export const BOAT_MATERIAL_PROFILES: Record<string, BoatMaterialProfile> = {
  BALANCED_SKIF: {
    id: "BALANCED_SKIF_PBR",
    roughness: 0.54,
    metalness: 0.08,
    envMapIntensity: 0.72,
    detailNormalScale: 0.12,
    detailTextureRepeat: 3,
    colorizable: true,
    receivesDamageOverlay: true,
  },
};
