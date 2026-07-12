export interface BoatCosmeticProfile {
  hullColorId: string;
  /** @deprecated Retained for older saved profiles. */
  secondaryColorId: string;
  /** @deprecated Retained for older saved profiles. */
  trimColorId: string;
  /** @deprecated Retained for older saved profiles. */
  hullPatternId: string;
  /** @deprecated Retained for older saved profiles. */
  emblemId: string;
  weaponFinishId: string;
  hullColor?: string;
  deckColor?: string;
  weaponColor?: string;
}

export type SailImageFit = "COVER" | "CONTAIN" | "STRETCH" | "CENTER_CROP";

export interface CustomSailImageSettings {
  assetId: string;
  fit: SailImageFit;
  scale: number;
  offsetX: number;
  offsetY: number;
  rotation: number;
  mirrorX: boolean;
  mirrorY: boolean;
  opacity: number;
  tint?: string;
  preserveColors: boolean;
}

/** @deprecated Use CustomSailImageSettings. */
export type CustomSailSettings = CustomSailImageSettings;

export interface SailCosmeticProfile {
  sailColorId: string;
  sailPatternId: string;
  sailEmblemId: string;
  ropeColorId: string;
  sailColor?: string;
  ropeColor?: string;
  customSail?: CustomSailImageSettings;
}

export interface PlayerLoadoutSelection {
  boatDefinitionId: string;
  weaponDefinitionId: string;
  ammunitionDefinitionId: string;
  cosmeticProfile: BoatCosmeticProfile;
  sailCosmeticProfile: SailCosmeticProfile;
}

export interface PresetColor {
  id: string;
  displayName: string;
  value: number;
}
export interface PresetOption {
  id: string;
  displayName: string;
}
export interface WeaponFinishDefinition extends PresetColor {
  roughness: number;
  metalness: number;
  envMapIntensity: number;
}

export const HULL_COLORS: PresetColor[] = [
  { id: "OCEAN_BLUE", displayName: "Walnut", value: 0x5b3826 },
  { id: "DEEP_RED", displayName: "Mahogany", value: 0x6c3025 },
  { id: "FOREST_GREEN", displayName: "Dark Oak", value: 0x3b412d },
  { id: "WARM_YELLOW", displayName: "Honey Oak", value: 0x8c663b },
  { id: "GRAPHITE", displayName: "Charred Oak", value: 0x28221e },
  { id: "IVORY", displayName: "Weathered Oak", value: 0x9b7650 },
  { id: "PURPLE", displayName: "Royal Walnut", value: 0x4e3030 },
  { id: "ORANGE", displayName: "Redwood", value: 0x8a4a2b },
];
export const SECONDARY_COLORS: PresetColor[] = [
  { id: "WHITE", displayName: "White", value: 0xf5f2e9 },
  { id: "BLACK", displayName: "Black", value: 0x17232d },
  { id: "STEEL", displayName: "Steel", value: 0x718596 },
  { id: "SAND", displayName: "Sand", value: 0xc9ad78 },
  { id: "DARK_NAVY", displayName: "Dark Navy", value: 0x102d4a },
];
export const TRIM_COLORS: PresetColor[] = [
  { id: "BRASS", displayName: "Brass", value: 0xd5a85e },
  { id: "STEEL", displayName: "Steel", value: 0x9aa8b2 },
  { id: "WHITE", displayName: "White", value: 0xf4f7f1 },
  { id: "BLACK", displayName: "Black", value: 0x182631 },
];
export const HULL_PATTERNS: PresetOption[] = [
  { id: "SOLID", displayName: "Solid" },
  { id: "CENTRAL_STRIPE", displayName: "Central Stripe" },
  { id: "DOUBLE_STRIPE", displayName: "Double Stripe" },
  { id: "SPLIT_HULL", displayName: "Split Hull" },
  { id: "WARNING_STRIPE", displayName: "Warning Stripe" },
  { id: "CAMOUFLAGE", displayName: "Simple Camouflage" },
];
export const EMBLEMS: PresetOption[] = [
  { id: "NONE", displayName: "None" },
  { id: "ANCHOR", displayName: "Anchor" },
  { id: "WAVE", displayName: "Wave" },
  { id: "SKULL", displayName: "Skull" },
  { id: "COMPASS", displayName: "Compass" },
  { id: "SHARK", displayName: "Shark" },
  { id: "LIGHTNING", displayName: "Lightning" },
  { id: "SHIELD", displayName: "Shield" },
];
export const WEAPON_FINISHES: WeaponFinishDefinition[] = [
  {
    id: "DARK_IRON",
    displayName: "Dark Iron",
    value: 0x182732,
    roughness: 0.42,
    metalness: 0.82,
    envMapIntensity: 0.8,
  },
  {
    id: "WEATHERED_STEEL",
    displayName: "Weathered Steel",
    value: 0x65737b,
    roughness: 0.62,
    metalness: 0.74,
    envMapIntensity: 0.75,
  },
  {
    id: "BRASS",
    displayName: "Brass",
    value: 0xb98242,
    roughness: 0.4,
    metalness: 0.85,
    envMapIntensity: 0.9,
  },
  {
    id: "PAINTED_NAVY",
    displayName: "Painted Navy",
    value: 0x1d5277,
    roughness: 0.52,
    metalness: 0.42,
    envMapIntensity: 0.65,
  },
  {
    id: "PAINTED_RED",
    displayName: "Painted Red",
    value: 0xa94243,
    roughness: 0.52,
    metalness: 0.42,
    envMapIntensity: 0.65,
  },
  {
    id: "INDUSTRIAL_YELLOW",
    displayName: "Industrial Yellow",
    value: 0xd29b32,
    roughness: 0.5,
    metalness: 0.5,
    envMapIntensity: 0.7,
  },
  {
    id: "BLACK_METAL",
    displayName: "Black Metal",
    value: 0x0e151b,
    roughness: 0.3,
    metalness: 0.92,
    envMapIntensity: 0.9,
  },
];
export const SAIL_COLORS: PresetColor[] = [
  { id: "BONE", displayName: "Bone Ivory", value: 0xd9d1bd },
  { id: "ASH", displayName: "Ash Grey", value: 0x999999 },
  { id: "STORM_BLUE", displayName: "Storm Blue", value: 0x446d7d },
  { id: "MUTED_CRIMSON", displayName: "Muted Crimson", value: 0x7b2636 },
  { id: "DARK_GREEN", displayName: "Dark Green", value: 0x355f4a },
  { id: "WEATHERED_BLACK", displayName: "Weathered Black", value: 0x15181d },
];
export const SAIL_PATTERNS: PresetOption[] = [
  { id: "PLAIN", displayName: "Plain" },
  { id: "VERTICAL_STRIPE", displayName: "Vertical Stripe" },
  { id: "SPLIT_CLOTH", displayName: "Split Cloth" },
  { id: "FADED_CHEVRON", displayName: "Faded Chevron" },
  { id: "WEATHERED_BORDER", displayName: "Weathered Border" },
  { id: "DARK_GEOMETRIC_MARK", displayName: "Dark Geometric Mark" },
];
export const SAIL_EMBLEMS: PresetOption[] = [
  { id: "NONE", displayName: "None" },
  { id: "ANCHOR", displayName: "Anchor" },
  { id: "EYE", displayName: "Eye" },
  { id: "KRAKEN", displayName: "Kraken" },
  { id: "BROKEN_COMPASS", displayName: "Broken Compass" },
  { id: "WAVE", displayName: "Wave" },
  { id: "MOON", displayName: "Moon" },
  { id: "HARPOON", displayName: "Harpoon" },
];
export const ROPE_COLORS: PresetColor[] = [
  { id: "NATURAL", displayName: "Natural", value: 0xb99568 },
  { id: "TARRED", displayName: "Tarred", value: 0x25201d },
  { id: "CRIMSON", displayName: "Crimson", value: 0x7b2636 },
];

export const DEFAULT_PLAYER_LOADOUT: PlayerLoadoutSelection = {
  boatDefinitionId: "BALANCED_SKIF",
  weaponDefinitionId: "BASIC_CANNON",
  ammunitionDefinitionId: "STANDARD",
  cosmeticProfile: {
    hullColorId: "OCEAN_BLUE",
    secondaryColorId: "WHITE",
    trimColorId: "BRASS",
    hullPatternId: "CENTRAL_STRIPE",
    emblemId: "ANCHOR",
    weaponFinishId: "DARK_IRON",
  },
  sailCosmeticProfile: {
    sailColorId: "BONE",
    sailPatternId: "PLAIN",
    sailEmblemId: "NONE",
    ropeColorId: "NATURAL",
  },
};

export interface LoadoutCatalog {
  boatIds?: ReadonlySet<string>;
  weaponIds?: ReadonlySet<string>;
  ammunitionIds?: ReadonlySet<string>;
  hullColorIds?: ReadonlySet<string>;
  secondaryColorIds?: ReadonlySet<string>;
  trimColorIds?: ReadonlySet<string>;
  hullPatternIds?: ReadonlySet<string>;
  emblemIds?: ReadonlySet<string>;
  weaponFinishIds?: ReadonlySet<string>;
  sailColorIds?: ReadonlySet<string>;
  sailPatternIds?: ReadonlySet<string>;
  sailEmblemIds?: ReadonlySet<string>;
  ropeColorIds?: ReadonlySet<string>;
  defaults?: Partial<PlayerLoadoutSelection> & {
    cosmeticProfile?: Partial<BoatCosmeticProfile>;
    sailCosmeticProfile?: Partial<SailCosmeticProfile>;
  };
}

const ids = (values: Array<{ id: string }>) =>
  new Set(values.map((value) => value.id));
const hullIds = ids(HULL_COLORS);
const secondaryIds = ids(SECONDARY_COLORS);
const trimIds = ids(TRIM_COLORS);
const patternIds = ids(HULL_PATTERNS);
const emblemIds = ids(EMBLEMS);
const finishIds = ids(WEAPON_FINISHES);
const sailColorIds = new Set([
  "BONE",
  "ASH",
  "STORM_BLUE",
  "MUTED_CRIMSON",
  "DARK_GREEN",
  "WEATHERED_BLACK",
]);
const sailPatternIds = new Set([
  "PLAIN",
  "VERTICAL_STRIPE",
  "SPLIT_CLOTH",
  "FADED_CHEVRON",
  "WEATHERED_BORDER",
  "DARK_GEOMETRIC_MARK",
]);
const sailEmblemIds = new Set([
  "NONE",
  "ANCHOR",
  "EYE",
  "KRAKEN",
  "BROKEN_COMPASS",
  "WAVE",
  "MOON",
  "HARPOON",
]);
const ropeColorIds = new Set(["NATURAL", "TARRED", "CRIMSON"]);
const sailImageFits = new Set<SailImageFit>([
  "COVER",
  "CONTAIN",
  "STRETCH",
  "CENTER_CROP",
]);

export function sanitizeHexColor(value: unknown): string | undefined {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)
    ? value.toLowerCase()
    : undefined;
}

export function sanitizeSailAssetId(value: unknown): string | undefined {
  return typeof value === "string" && /^[0-9a-f]{64}$/i.test(value)
    ? value.toLowerCase()
    : undefined;
}

const finiteOr = (value: unknown, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;
const clamp = (value: number, minimum: number, maximum: number) =>
  Math.min(maximum, Math.max(minimum, value));

export function sanitizeCustomSailSettings(
  value: unknown,
): CustomSailImageSettings | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const input = value as Record<string, unknown>;
  const assetId = sanitizeSailAssetId(input.assetId);
  if (!assetId) return;
  const fit = sailImageFits.has(input.fit as SailImageFit)
    ? (input.fit as SailImageFit)
    : "COVER";
  const tint = sanitizeHexColor(input.tint);
  return {
    assetId,
    fit,
    scale: clamp(finiteOr(input.scale, 1), 0.25, 4),
    offsetX: clamp(finiteOr(input.offsetX, 0), -1, 1),
    offsetY: clamp(finiteOr(input.offsetY, 0), -1, 1),
    rotation: clamp(finiteOr(input.rotation, 0), -180, 180),
    mirrorX: input.mirrorX === true,
    mirrorY: input.mirrorY === true,
    opacity: clamp(finiteOr(input.opacity, 1), 0, 1),
    ...(tint ? { tint } : {}),
    preserveColors: input.preserveColors !== false,
  };
}

export function sanitizePlayerLoadout(
  value: unknown,
  catalog: LoadoutCatalog = {},
): { loadout: PlayerLoadoutSelection; changed: boolean } {
  const input =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  const cosmetic =
    input.cosmeticProfile && typeof input.cosmeticProfile === "object"
      ? (input.cosmeticProfile as Record<string, unknown>)
      : {};
  const sailCosmetic =
    input.sailCosmeticProfile && typeof input.sailCosmeticProfile === "object"
      ? (input.sailCosmeticProfile as Record<string, unknown>)
      : {};
  const defaults = {
    ...DEFAULT_PLAYER_LOADOUT,
    ...catalog.defaults,
    cosmeticProfile: {
      ...DEFAULT_PLAYER_LOADOUT.cosmeticProfile,
      ...catalog.defaults?.cosmeticProfile,
    },
    sailCosmeticProfile: {
      ...DEFAULT_PLAYER_LOADOUT.sailCosmeticProfile,
      ...catalog.defaults?.sailCosmeticProfile,
    },
  };
  const valid = (
    candidate: unknown,
    allowed: ReadonlySet<string> | undefined,
    fallback: string,
  ) =>
    typeof candidate === "string" && (!allowed || allowed.has(candidate))
      ? candidate
      : fallback;
  const hullColor = sanitizeHexColor(cosmetic.hullColor);
  const deckColor = sanitizeHexColor(cosmetic.deckColor);
  const weaponColor = sanitizeHexColor(cosmetic.weaponColor);
  const sailColor = sanitizeHexColor(sailCosmetic.sailColor);
  const ropeColor = sanitizeHexColor(sailCosmetic.ropeColor);
  const customSail = sanitizeCustomSailSettings(sailCosmetic.customSail);
  const loadout: PlayerLoadoutSelection = {
    boatDefinitionId: valid(
      input.boatDefinitionId,
      catalog.boatIds ?? new Set(["BALANCED_SKIF"]),
      defaults.boatDefinitionId,
    ),
    weaponDefinitionId: valid(
      input.weaponDefinitionId,
      catalog.weaponIds ?? new Set(["BASIC_CANNON"]),
      defaults.weaponDefinitionId,
    ),
    ammunitionDefinitionId: valid(
      input.ammunitionDefinitionId,
      catalog.ammunitionIds ?? new Set(["STANDARD", "EXPLOSIVE"]),
      defaults.ammunitionDefinitionId,
    ),
    cosmeticProfile: {
      hullColorId: valid(
        cosmetic.hullColorId,
        catalog.hullColorIds ?? hullIds,
        defaults.cosmeticProfile.hullColorId,
      ),
      secondaryColorId: valid(
        cosmetic.secondaryColorId,
        catalog.secondaryColorIds ?? secondaryIds,
        defaults.cosmeticProfile.secondaryColorId,
      ),
      trimColorId: valid(
        cosmetic.trimColorId,
        catalog.trimColorIds ?? trimIds,
        defaults.cosmeticProfile.trimColorId,
      ),
      hullPatternId: valid(
        cosmetic.hullPatternId,
        catalog.hullPatternIds ?? patternIds,
        defaults.cosmeticProfile.hullPatternId,
      ),
      emblemId: valid(
        cosmetic.emblemId,
        catalog.emblemIds ?? emblemIds,
        defaults.cosmeticProfile.emblemId,
      ),
      weaponFinishId: valid(
        cosmetic.weaponFinishId,
        catalog.weaponFinishIds ?? finishIds,
        defaults.cosmeticProfile.weaponFinishId,
      ),
      ...(hullColor ? { hullColor } : {}),
      ...(deckColor ? { deckColor } : {}),
      ...(weaponColor ? { weaponColor } : {}),
    },
    sailCosmeticProfile: {
      sailColorId: valid(
        sailCosmetic.sailColorId,
        catalog.sailColorIds ?? sailColorIds,
        defaults.sailCosmeticProfile.sailColorId,
      ),
      sailPatternId: valid(
        sailCosmetic.sailPatternId,
        catalog.sailPatternIds ?? sailPatternIds,
        defaults.sailCosmeticProfile.sailPatternId,
      ),
      sailEmblemId: valid(
        sailCosmetic.sailEmblemId,
        catalog.sailEmblemIds ?? sailEmblemIds,
        defaults.sailCosmeticProfile.sailEmblemId,
      ),
      ropeColorId: valid(
        sailCosmetic.ropeColorId,
        catalog.ropeColorIds ?? ropeColorIds,
        defaults.sailCosmeticProfile.ropeColorId,
      ),
      ...(sailColor ? { sailColor } : {}),
      ...(ropeColor ? { ropeColor } : {}),
      ...(customSail ? { customSail } : {}),
    },
  };
  return {
    loadout,
    changed: JSON.stringify(loadout) !== JSON.stringify(value),
  };
}

export function isValidPlayerLoadout(
  value: unknown,
  catalog?: LoadoutCatalog,
): value is PlayerLoadoutSelection {
  return !sanitizePlayerLoadout(value, catalog).changed;
}

export function presetValue(
  values: PresetColor[],
  id: string,
  fallback: number,
) {
  return values.find((value) => value.id === id)?.value ?? fallback;
}
