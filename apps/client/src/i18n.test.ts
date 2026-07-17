import { afterEach, describe, expect, it } from "vitest";
import { getLanguage, setLanguage, t } from "./i18n";

describe("client language", () => {
  afterEach(() => setLanguage("es"));

  it("defaults to Spanish and interpolates translated values", () => {
    setLanguage("es");
    expect(getLanguage()).toBe("es");
    expect(t("Captain {name}", { name: "Luna" })).toBe("Capitán Luna");
  });

  it("keeps English available", () => {
    setLanguage("en");
    expect(t("Create Private Arena")).toBe("Create Private Arena");
  });
});
