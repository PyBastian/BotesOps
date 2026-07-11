import {
  BASIC_CANNON,
  BOATS,
  DEFAULT_PLAYER_LOADOUT,
  EMBLEMS,
  HULL_COLORS,
  HULL_PATTERNS,
  PROJECTILES,
  ROPE_COLORS,
  SAIL_COLORS,
  SAIL_EMBLEMS,
  SAIL_PATTERNS,
  sanitizePlayerLoadout,
  SECONDARY_COLORS,
  TRIM_COLORS,
  WEAPON_FINISHES,
  type PresetColor,
  type PresetOption,
  type WeaponFinishDefinition,
  type PlayerLoadoutSelection,
} from "@game/protocol";
import type { PublicGameConfig } from "@game/config/public";
import type { LocalPlayerProfile } from "../profile/PlayerProfile";
import { CustomizationPreviewRenderer } from "../rendering/CustomizationPreviewRenderer";

export class CustomizationView {
  readonly element = document.createElement("section");
  private selection: PlayerLoadoutSelection;
  private readonly controls = document.createElement("div");
  private readonly previewHost = document.createElement("div");
  private readonly stats = document.createElement("div");
  private readonly preview: CustomizationPreviewRenderer;
  private readonly selects = new Map<string, HTMLSelectElement>();
  private readonly hullColors: PresetColor[];
  private readonly secondaryColors: PresetColor[];
  private readonly trimColors: PresetColor[];
  private readonly hullPatterns: PresetOption[];
  private readonly emblems: PresetOption[];
  private readonly weaponFinishes: WeaponFinishDefinition[];
  private readonly sailColors: PresetColor[];
  private readonly sailPatterns: PresetOption[];
  private readonly sailEmblems: PresetOption[];
  private readonly ropeColors: PresetColor[];

  constructor(
    profile: LocalPlayerProfile,
    continueWith: (selection: PlayerLoadoutSelection) => void,
    back: () => void,
    publicConfig?: PublicGameConfig,
  ) {
    this.hullColors = publicConfig?.customization.hullColors ?? HULL_COLORS;
    this.secondaryColors =
      publicConfig?.customization.secondaryColors ?? SECONDARY_COLORS;
    this.trimColors = publicConfig?.customization.trimColors ?? TRIM_COLORS;
    this.hullPatterns =
      publicConfig?.customization.hullPatterns ?? HULL_PATTERNS;
    this.emblems = publicConfig?.customization.emblems ?? EMBLEMS;
    this.weaponFinishes =
      publicConfig?.customization.weaponFinishes ?? WEAPON_FINISHES;
    this.sailColors = publicConfig?.customization.sailColors ?? SAIL_COLORS;
    this.sailPatterns =
      publicConfig?.customization.sailPatterns ?? SAIL_PATTERNS;
    this.sailEmblems = publicConfig?.customization.sailEmblems ?? SAIL_EMBLEMS;
    this.ropeColors = publicConfig?.customization.ropeColors ?? ROPE_COLORS;
    this.selection = sanitizePlayerLoadout(profile.loadout).loadout;
    this.element.className = "workshop-shell";
    const header = document.createElement("header");
    header.className = "workshop-header";
    header.innerHTML =
      '<div><span class="eyebrow">Tidefire · outfitting dock</span><h1>Boat Workshop</h1><p>Make your mark before you take the helm.</p></div>';
    const backButton = button("Back to lobby", back);
    backButton.className = "quiet-action";
    header.append(backButton);
    this.previewHost.className = "workshop-preview";
    this.preview = new CustomizationPreviewRenderer(
      this.previewHost,
      this.selection,
    );
    const previewTools = document.createElement("div");
    previewTools.className = "preview-tools";
    const resetCamera = button("Reset camera", () =>
      this.preview.resetCamera(),
    );
    const fire = button("Test fire", () => this.preview.firePreview());
    previewTools.append(resetCamera, fire);
    this.previewHost.append(previewTools);

    this.controls.className = "workshop-controls";
    this.controls.append(sectionLabel("Loadout"));
    this.addSelect(
      "boatDefinitionId",
      "Boat",
      definitionOptions(
        publicConfig?.boats.definitions,
        "BALANCED_SKIF",
        "Balanced Skiff",
      ),
    );
    this.addSelect(
      "weaponDefinitionId",
      "Weapon",
      definitionOptions(
        publicConfig?.weapons.definitions,
        "BASIC_CANNON",
        "Deck Cannon",
      ),
    );
    this.addSelect(
      "ammunitionDefinitionId",
      "Ammunition",
      definitionOptions(
        publicConfig?.ammunition.definitions,
        "STANDARD",
        "Standard",
      ),
    );
    this.controls.append(sectionLabel("Appearance"));
    this.addSelect("hullColorId", "Hull paint", this.hullColors);
    this.addSelect("secondaryColorId", "Secondary paint", this.secondaryColors);
    this.addSelect("trimColorId", "Trim", this.trimColors);
    this.addSelect("hullPatternId", "Pattern", this.hullPatterns);
    this.addSelect("emblemId", "Emblem", this.emblems);
    this.addSelect("weaponFinishId", "Weapon finish", this.weaponFinishes);
    if (publicConfig?.features.sailCustomization !== false) {
      this.controls.append(sectionLabel("Sailcloth"));
      this.addSelect("sailColorId", "Sail color", this.sailColors);
      this.addSelect("sailPatternId", "Sail pattern", this.sailPatterns);
      this.addSelect("sailEmblemId", "Sail emblem", this.sailEmblems);
      this.addSelect("ropeColorId", "Rope color", this.ropeColors);
    }
    this.controls.append(sectionLabel("Readout"), this.stats);
    this.updateStats();
    const actions = document.createElement("div");
    actions.className = "workshop-actions";
    const reset = button("Reset appearance", () =>
      this.setSelection(structuredClone(DEFAULT_PLAYER_LOADOUT)),
    );
    const randomize = button("Randomize", () => this.randomize());
    const continueButton = button("Continue to room", () =>
      continueWith(structuredClone(this.selection)),
    );
    reset.className = "quiet-action";
    randomize.className = "quiet-action";
    continueButton.className = "primary-action continue-action";
    actions.append(reset, randomize, continueButton);
    this.controls.append(actions);
    const body = document.createElement("div");
    body.className = "workshop-body";
    body.append(this.previewHost, this.controls);
    this.element.append(header, body);
  }

  dispose() {
    this.preview.dispose();
    this.element.remove();
  }

  private addSelect(
    key: string,
    label: string,
    options: Array<{ id: string; displayName: string }>,
  ) {
    const wrapper = document.createElement("label");
    wrapper.className = "workshop-field";
    const caption = document.createElement("span");
    caption.textContent = label;
    const select = document.createElement("select");
    select.setAttribute("aria-label", label);
    for (const option of options) {
      const item = document.createElement("option");
      item.value = option.id;
      item.textContent = option.displayName;
      select.append(item);
    }
    select.value = this.valueFor(key);
    select.onchange = () => {
      this.setValue(key, select.value);
    };
    wrapper.append(caption, select);
    this.controls.append(wrapper);
    this.selects.set(key, select);
  }

  private valueFor(key: string) {
    if (
      key === "hullColorId" ||
      key === "secondaryColorId" ||
      key === "trimColorId" ||
      key === "hullPatternId" ||
      key === "emblemId" ||
      key === "weaponFinishId"
    )
      return this.selection.cosmeticProfile[key];
    if (
      key === "sailColorId" ||
      key === "sailPatternId" ||
      key === "sailEmblemId" ||
      key === "ropeColorId"
    )
      return this.selection.sailCosmeticProfile[key];
    return this.selection[
      key as
        | "boatDefinitionId"
        | "weaponDefinitionId"
        | "ammunitionDefinitionId"
    ];
  }

  private setValue(key: string, value: string) {
    if (
      key === "hullColorId" ||
      key === "secondaryColorId" ||
      key === "trimColorId" ||
      key === "hullPatternId" ||
      key === "emblemId" ||
      key === "weaponFinishId"
    )
      this.selection.cosmeticProfile[key] = value;
    else if (
      key === "sailColorId" ||
      key === "sailPatternId" ||
      key === "sailEmblemId" ||
      key === "ropeColorId"
    )
      this.selection.sailCosmeticProfile[key] = value;
    else
      this.selection[
        key as
          | "boatDefinitionId"
          | "weaponDefinitionId"
          | "ammunitionDefinitionId"
      ] = value;
    this.preview.setSelection(this.selection);
    this.updateStats();
  }

  private setSelection(selection: PlayerLoadoutSelection) {
    this.selection = selection;
    for (const [key, select] of this.selects) select.value = this.valueFor(key);
    this.preview.setSelection(this.selection);
    this.updateStats();
  }

  private randomize() {
    const pick = <T extends { id: string }>(items: T[]) =>
      items[Math.floor(Math.random() * items.length)]!.id;
    this.setSelection({
      ...this.selection,
      cosmeticProfile: {
        ...this.selection.cosmeticProfile,
        hullColorId: pick(this.hullColors),
        secondaryColorId: pick(this.secondaryColors),
        trimColorId: pick(this.trimColors),
        hullPatternId: pick(this.hullPatterns),
        emblemId: pick(this.emblems),
        weaponFinishId: pick(this.weaponFinishes),
      },
      sailCosmeticProfile: {
        ...this.selection.sailCosmeticProfile,
        sailColorId: pick(this.sailColors),
        sailPatternId: pick(this.sailPatterns),
        sailEmblemId: pick(this.sailEmblems),
        ropeColorId: pick(this.ropeColors),
      },
    });
  }

  private updateStats() {
    const boat = BOATS.BALANCED_SKIF;
    const weapon = BASIC_CANNON;
    this.stats.innerHTML = "";
    for (const [label, value] of [
      ["Speed", boat.maxForwardSpeed / 15],
      ["Acceleration", boat.acceleration / 8],
      ["Handling", boat.turnRate / 1.65],
      ["Health", boat.maxHealth / 100],
      ["Wave stability", boat.turbulenceResistance],
    ] as const) {
      const row = document.createElement("div");
      row.className = "stat-row";
      row.innerHTML = `<span>${label}</span><progress max="1" value="${Math.min(1, value)}"></progress>`;
      this.stats.append(row);
    }
    const note = document.createElement("small");
    note.className = "workshop-note";
    note.textContent = `${weapon.displayName} · ${Math.round(weapon.maximumMuzzleSpeed)} m/s max · ${PROJECTILES[this.selection.ammunitionDefinitionId as "STANDARD" | "EXPLOSIVE"].displayName} ammunition`;
    this.stats.append(note);
  }
}

function sectionLabel(text: string) {
  const element = document.createElement("span");
  element.className = "workshop-section-label";
  element.textContent = text;
  return element;
}

function button(label: string, action: () => void) {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = label;
  element.onclick = action;
  return element;
}

function definitionOptions(
  definitions:
    | Record<string, { displayName?: string; display_name?: string }>
    | undefined,
  fallbackId: string,
  fallbackName: string,
) {
  if (!definitions) return [{ id: fallbackId, displayName: fallbackName }];
  const options = Object.entries(definitions).map(([id, definition]) => ({
    id,
    displayName:
      typeof definition.display_name === "string"
        ? definition.display_name
        : id,
  }));
  return options.length
    ? options
    : [{ id: fallbackId, displayName: fallbackName }];
}
