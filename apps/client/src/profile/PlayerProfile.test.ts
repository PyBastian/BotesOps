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
    expect(profile.version).toBe(4);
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

  it("adds safe mobile defaults while migrating older profiles", () => {
    const profile = parsePlayerProfile({
      version: 3,
      loadout: structuredClone(DEFAULT_PLAYER_LOADOUT),
      mobileControls: {
        layout: "LEFT_HANDED",
        uiScale: 4,
        opacity: -1,
        aimSensitivity: 0.1,
        hapticsEnabled: false,
      },
    });
    expect(profile.version).toBe(4);
    expect(profile.mobileControls).toMatchObject({
      layout: "LEFT_HANDED",
      uiScale: 1.25,
      opacity: 0.45,
      aimSensitivity: 0.5,
      hapticsEnabled: false,
      autoFullscreen: true,
    });
  });

  it("falls back when the stored profile is invalid", () => {
    expect(parsePlayerProfile({ version: 2, loadout: {} })).toEqual(
      defaultPlayerProfile(),
    );
    expect(parsePlayerProfile(null)).toEqual(defaultPlayerProfile());
  });

  it("migrates custom colors and clamps custom sail transforms", () => {
    const loadout = structuredClone(DEFAULT_PLAYER_LOADOUT);
    Object.assign(loadout.cosmeticProfile, { hullColor: "#Aa1133" });
    Object.assign(loadout.sailCosmeticProfile, {
      sailColor: "javascript:bad",
      customSail: {
        assetId: "a".repeat(64),
        fit: "COVER",
        scale: 99,
        offsetX: -99,
        offsetY: 0,
        rotation: 900,
        mirrorX: false,
        mirrorY: true,
        opacity: 4,
        preserveColors: true,
      },
    });
    const profile = parsePlayerProfile({
      ...defaultPlayerProfile(),
      version: 2,
      loadout,
    });
    expect(profile.loadout.cosmeticProfile.hullColor).toBe("#aa1133");
    expect(profile.loadout.sailCosmeticProfile.sailColor).toBeUndefined();
    expect(profile.loadout.sailCosmeticProfile.customSail).toMatchObject({
      scale: 4,
      offsetX: -1,
      rotation: 180,
      opacity: 1,
    });
  });
});
