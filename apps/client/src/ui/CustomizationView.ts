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
  type PlayerLoadoutSelection,
  type PresetColor,
  type PresetOption,
  type WeaponFinishDefinition,
} from "@game/protocol";
import type { PublicGameConfig } from "@game/config/public";
import type { LocalPlayerProfile } from "../profile/PlayerProfile";
import { MenuScene } from "./MenuScene";

export class WorkshopPanel {
  readonly element = document.createElement("section");
  private selection: PlayerLoadoutSelection;
  private readonly controls = document.createElement("div");
  private readonly stats = document.createElement("div");
  private readonly selects = new Map<string, HTMLSelectElement>();
  private readonly choiceGroups = new Map<string, HTMLElement>();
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
    private readonly profile: LocalPlayerProfile,
    private readonly scene: MenuScene,
    publicConfig?: PublicGameConfig,
    private readonly profileChanged?: () => void,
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
    profile.loadout = structuredClone(this.selection);
    this.element.className = "menu-workshop";
    this.build(publicConfig);
  }

  dispose() {
    this.element.replaceChildren();
    this.selects.clear();
    this.choiceGroups.clear();
  }

  private build(publicConfig?: PublicGameConfig) {
    const heading = document.createElement("div");
    heading.className = "menu-panel-heading";
    heading.innerHTML =
      '<span class="eyebrow">Captain’s Workshop</span><p>Shape the vessel without leaving the tide.</p>';
    this.element.append(heading);

    this.controls.className = "workshop-controls";
    this.controls.append(sectionLabel("Hull & deck"));
    this.addChoices("hullColorId", "Wood finish", this.hullColors, true);
    this.addChoices(
      "secondaryColorId",
      "Deck finish",
      this.secondaryColors,
      true,
    );
    this.addChoices("trimColorId", "Metal trim", this.trimColors, true);
    this.addChoices("hullPatternId", "Hull pattern", this.hullPatterns);
    this.addChoices("emblemId", "Hull emblem", this.emblems);

    this.controls.append(sectionLabel("Sail & rigging"));
    if (publicConfig?.features.sailCustomization !== false) {
      this.addChoices("sailColorId", "Sail fabric", this.sailColors, true);
      this.addChoices("sailPatternId", "Sail pattern", this.sailPatterns);
      this.addChoices("sailEmblemId", "Flag / emblem", this.sailEmblems);
      this.addChoices("ropeColorId", "Rope", this.ropeColors, true);
    }
    this.controls.append(sectionLabel("Sail deployment"), this.sailControls());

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
    this.controls.append(sectionLabel("Readout"), this.stats);
    this.updateStats();

    const actions = document.createElement("div");
    actions.className = "workshop-actions";
    const reset = button("Reset defaults", () =>
      this.setSelection(structuredClone(DEFAULT_PLAYER_LOADOUT)),
    );
    const randomize = button("Randomize", () => this.randomize());
    reset.className = "quiet-action";
    randomize.className = "quiet-action";
    actions.append(reset, randomize);
    this.controls.append(actions);
    this.element.append(this.controls);
  }

  private sailControls() {
    const wrapper = document.createElement("div");
    wrapper.className = "sail-state-controls";
    for (const [label, state] of [
      ["Furled", "FURLED"],
      ["Half Sail", "HALF"],
      ["Full Sail", "FULL"],
    ] as const) {
      const control = button(label, () => this.scene.setPreviewSail(state));
      control.className = "preset-button";
      wrapper.append(control);
    }
    const preview = button("Preview sail", () => this.scene.startPreviewSail());
    preview.className = "quiet-action preset-button";
    wrapper.append(preview);
    return wrapper;
  }

  private addChoices(
    key: string,
    label: string,
    options: Array<{ id: string; displayName: string; value?: number }>,
    colors = false,
  ) {
    const field = document.createElement("fieldset");
    field.className = "preset-field";
    const legend = document.createElement("legend");
    legend.textContent = label;
    field.append(legend);
    const choices = document.createElement("div");
    choices.className = "preset-choices";
    this.choiceGroups.set(key, choices);
    for (const option of options) {
      const control = button(option.displayName, () => {
        this.setValue(key, option.id);
        choices
          .querySelectorAll("button")
          .forEach((item) =>
            item.classList.toggle("selected", item === control),
          );
      });
      control.className = "preset-button";
      control.dataset.value = option.id;
      control.setAttribute(
        "aria-pressed",
        String(this.valueFor(key) === option.id),
      );
      if (colors && option.value !== undefined)
        control.style.setProperty(
          "--swatch",
          `#${option.value.toString(16).padStart(6, "0")}`,
        );
      if (this.valueFor(key) === option.id) control.classList.add("selected");
      choices.append(control);
    }
    field.append(choices);
    this.controls.append(field);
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
    select.onchange = () => this.setValue(key, select.value);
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
    this.profile.loadout = structuredClone(this.selection);
    this.scene.updateLoadout(this.selection);
    this.profileChanged?.();
    this.updateStats();
    this.refreshChoices();
  }

  private setSelection(selection: PlayerLoadoutSelection) {
    this.selection = sanitizePlayerLoadout(selection).loadout;
    this.profile.loadout = structuredClone(this.selection);
    for (const [key, select] of this.selects) select.value = this.valueFor(key);
    this.scene.updateLoadout(this.selection);
    this.profileChanged?.();
    this.updateStats();
    this.refreshChoices();
  }

  private refreshChoices() {
    for (const [key, choices] of this.choiceGroups) {
      const selected = this.valueFor(key);
      choices.querySelectorAll<HTMLButtonElement>("button").forEach((item) => {
        const isSelected = item.dataset.value === selected;
        item.classList.toggle("selected", isSelected);
        item.setAttribute("aria-pressed", String(isSelected));
      });
    }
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
      typeof definition.displayName === "string"
        ? definition.displayName
        : typeof definition.display_name === "string"
          ? definition.display_name
          : id,
  }));
  return options.length
    ? options
    : [{ id: fallbackId, displayName: fallbackName }];
}
