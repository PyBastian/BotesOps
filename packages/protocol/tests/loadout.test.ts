import { describe, expect, it } from "vitest";
import {
  DEFAULT_PLAYER_LOADOUT,
  isValidPlayerLoadout,
  sanitizePlayerLoadout,
} from "../src/index";

describe("player loadouts", () => {
  it("keeps supported selections intact", () => {
    const result = sanitizePlayerLoadout(DEFAULT_PLAYER_LOADOUT);
    expect(result.changed).toBe(false);
    expect(result.loadout).toEqual(DEFAULT_PLAYER_LOADOUT);
    expect(isValidPlayerLoadout(DEFAULT_PLAYER_LOADOUT)).toBe(true);
  });

  it("falls back safely for untrusted room options", () => {
    const result = sanitizePlayerLoadout({
      boatDefinitionId: "UNSUPPORTED_BOAT",
      weaponDefinitionId: "UNSUPPORTED_WEAPON",
      ammunitionDefinitionId: "NUKE",
      cosmeticProfile: {
        hullColorId: "NOT_A_COLOR",
        secondaryColorId: "WHITE",
        trimColorId: "BRASS",
        hullPatternId: "SOLID",
        emblemId: "NONE",
        weaponFinishId: "DARK_IRON",
      },
    });
    expect(result.changed).toBe(true);
    expect(result.loadout).toMatchObject({
      boatDefinitionId: DEFAULT_PLAYER_LOADOUT.boatDefinitionId,
      weaponDefinitionId: DEFAULT_PLAYER_LOADOUT.weaponDefinitionId,
      ammunitionDefinitionId: DEFAULT_PLAYER_LOADOUT.ammunitionDefinitionId,
      cosmeticProfile: {
        ...DEFAULT_PLAYER_LOADOUT.cosmeticProfile,
        hullPatternId: "SOLID",
        emblemId: "NONE",
      },
    });
    expect(isValidPlayerLoadout(result.loadout)).toBe(true);
    expect(isValidPlayerLoadout({})).toBe(false);
  });
});
