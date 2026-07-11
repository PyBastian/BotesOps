import { describe, expect, it } from "vitest";
import { DEFAULT_PLAYER_LOADOUT } from "@game/protocol";
import { defaultPlayerProfile, parsePlayerProfile } from "./PlayerProfile";

describe("player profile settings", () => {
  it("migrates a valid version-one profile", () => {
    const profile = parsePlayerProfile({
      version: 1,
      displayName: "The Cartographer",
      loadout: structuredClone(DEFAULT_PLAYER_LOADOUT),
      audioSettings: { masterVolume: 0.4 },
    });
    expect(profile.version).toBe(2);
    expect(profile.displayName).toBe("The Cartographer");
    expect(profile.audioSettings.masterVolume).toBe(0.4);
    expect(profile.minimapSettings.orientation).toBe("HEADING_UP");
  });

  it("clamps unsafe persisted settings", () => {
    const profile = parsePlayerProfile({
      ...defaultPlayerProfile(),
      minimapSettings: { zoom: 99, opacity: -2, orientation: "SIDEWAYS" },
      audioSettings: { masterVolume: Number.NaN, effectsVolume: 4 },
    });
    expect(profile.minimapSettings.zoom).toBe(2.5);
    expect(profile.minimapSettings.opacity).toBe(0.45);
    expect(profile.minimapSettings.orientation).toBe("HEADING_UP");
    expect(profile.audioSettings.masterVolume).toBe(1);
    expect(profile.audioSettings.effectsVolume).toBe(1);
  });

  it("falls back when the stored profile is invalid", () => {
    expect(parsePlayerProfile({ version: 2, loadout: {} })).toEqual(
      defaultPlayerProfile(),
    );
    expect(parsePlayerProfile(null)).toEqual(defaultPlayerProfile());
  });
});
