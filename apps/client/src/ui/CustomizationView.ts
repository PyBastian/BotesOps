import {
  BASIC_CANNON,
  BOATS,
  DEFAULT_PLAYER_LOADOUT,
  HULL_COLORS,
  PROJECTILES,
  ROPE_COLORS,
  SAIL_COLORS,
  sanitizePlayerLoadout,
  SECONDARY_COLORS,
  TRIM_COLORS,
  WEAPON_FINISHES,
  type PlayerLoadoutSelection,
  type PresetColor,
} from "@game/protocol";
import type { PublicGameConfig } from "@game/config/public";
import { AudioManager } from "../assets/AudioManager";
import type { LocalPlayerProfile } from "../profile/PlayerProfile";
import { ColorPicker, normalizeHex, type ColorSwatch } from "./ColorPicker";
import {
  SailImageUpload,
  type CustomSailSettings,
  type SailImageFit,
} from "./SailImageUpload";
import { MenuScene } from "./MenuScene";
import { t } from "../i18n";

type ColorKey =
  | "hullColor"
  | "deckColor"
  | "weaponColor"
  | "sailColor"
  | "ropeColor";

export class WorkshopPanel {
  readonly element = document.createElement("section");
  private selection: PlayerLoadoutSelection;
  private readonly controls = document.createElement("div");
  private readonly stats = document.createElement("div");
  private readonly selects = new Map<string, HTMLSelectElement>();
  private readonly colorPickers = new Map<ColorKey, ColorPicker>();
  private readonly panels = new Map<string, HTMLElement>();
  private readonly audio = new AudioManager();
  private readonly hullColors: PresetColor[];
  private readonly deckColors: PresetColor[];
  private readonly weaponFinishes: PresetColor[];
  private readonly sailColors: PresetColor[];
  private readonly ropeColors: PresetColor[];
  private readonly publicConfig?: PublicGameConfig;
  private sailUpload?: SailImageUpload;
  private saveStatus = document.createElement("span");

  constructor(
    private readonly profile: LocalPlayerProfile,
    private readonly scene: MenuScene,
    publicConfig?: PublicGameConfig,
    private readonly profileChanged?: () => void,
  ) {
    this.publicConfig = publicConfig;
    this.hullColors = publicConfig?.customization.hullColors ?? HULL_COLORS;
    this.deckColors =
      publicConfig?.customization.secondaryColors ?? SECONDARY_COLORS;
    this.weaponFinishes =
      publicConfig?.customization.weaponFinishes ?? WEAPON_FINISHES;
    this.sailColors = publicConfig?.customization.sailColors ?? SAIL_COLORS;
    this.ropeColors = publicConfig?.customization.ropeColors ?? ROPE_COLORS;
    this.selection = sanitizePlayerLoadout(profile.loadout).loadout;
    profile.loadout = structuredClone(this.selection);
    this.audio.setMasterVolume(
      profile.audioSettings.muted ? 0 : profile.audioSettings.masterVolume,
    );
    this.audio.setEffectsVolume(profile.audioSettings.effectsVolume);
    this.audio.setUiVolume(profile.audioSettings.uiVolume);
    if (publicConfig?.audio) {
      this.audio.setMaximumSimultaneousSounds(
        publicConfig.audio.maximumSimultaneousSounds,
      );
      this.audio.setRandomization(
        publicConfig.audio.pitchVariation,
        publicConfig.audio.volumeVariation,
      );
      this.audio.setSpatialAttenuation(publicConfig.audio.spatialAttenuation);
    }
    this.element.className = "menu-workshop";
    this.build();
  }

  dispose() {
    this.sailUpload?.dispose();
    this.colorPickers.forEach((picker) => picker.dispose());
    this.colorPickers.clear();
    this.audio.dispose();
    this.element.replaceChildren();
    this.selects.clear();
    this.panels.clear();
  }

  private build() {
    const heading = document.createElement("div");
    heading.className = "menu-panel-heading";
    const eyebrow = document.createElement("span");
    eyebrow.className = "eyebrow";
    eyebrow.textContent = t("Captain’s Workshop");
    const description = document.createElement("p");
    description.textContent = t(
      "Tune the working parts. Leave the trinkets ashore.",
    );
    heading.append(eyebrow, description);
    this.element.append(heading);

    this.controls.className = "workshop-controls workshop-compact";
    const tabs = document.createElement("div");
    tabs.className = "workshop-category-tabs";
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", t("Workshop category"));
    const panelHost = document.createElement("div");
    panelHost.className = "workshop-category-panels";
    const tabButtons: HTMLButtonElement[] = [];
    for (const category of ["Hull", "Sail", "Rigging", "Weapon", "Preview"]) {
      const id = category.toLowerCase();
      const panel = document.createElement("section");
      panel.className = "workshop-category-panel";
      panel.id = `workshop-${id}-panel`;
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", `workshop-${id}-tab`);
      panel.hidden = id !== "hull";
      this.panels.set(id, panel);
      panelHost.append(panel);

      const tab = document.createElement("button");
      tab.type = "button";
      tab.id = `workshop-${id}-tab`;
      tab.className = "workshop-category-tab";
      tab.textContent = t(category);
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-controls", panel.id);
      tab.setAttribute("aria-selected", String(id === "hull"));
      tab.tabIndex = id === "hull" ? 0 : -1;
      tab.onclick = () => this.showCategory(id, tabButtons);
      tabButtons.push(tab);
      tabs.append(tab);
    }
    tabs.onkeydown = (event) => {
      const current = tabButtons.indexOf(
        document.activeElement as HTMLButtonElement,
      );
      if (current < 0) return;
      const next =
        event.key === "ArrowRight" || event.key === "ArrowDown"
          ? (current + 1) % tabButtons.length
          : event.key === "ArrowLeft" || event.key === "ArrowUp"
            ? (current - 1 + tabButtons.length) % tabButtons.length
            : event.key === "Home"
              ? 0
              : event.key === "End"
                ? tabButtons.length - 1
                : -1;
      if (next < 0) return;
      event.preventDefault();
      tabButtons[next]!.click();
      tabButtons[next]!.focus();
    };
    this.controls.append(tabs, panelHost);
    this.buildHull(this.panels.get("hull")!);
    this.buildSail(this.panels.get("sail")!);
    this.buildRigging(this.panels.get("rigging")!);
    this.buildWeapon(this.panels.get("weapon")!);
    this.buildPreview(this.panels.get("preview")!);

    const actions = document.createElement("div");
    actions.className = "workshop-actions workshop-sticky-actions";
    const save = button("Save", () => this.save());
    save.className = "primary-action";
    const reset = button("Reset", () =>
      this.setSelection(structuredClone(DEFAULT_PLAYER_LOADOUT)),
    );
    const randomize = button("Randomize", () => this.randomize());
    reset.className = "quiet-action";
    randomize.className = "quiet-action";
    this.saveStatus.className = "workshop-save-status";
    this.saveStatus.setAttribute("role", "status");
    this.saveStatus.setAttribute("aria-live", "polite");
    actions.append(save, reset, randomize, this.saveStatus);
    this.controls.append(actions);
    this.element.append(this.controls);
  }

  private buildHull(panel: HTMLElement) {
    panel.append(sectionIntro("Hull", "Wood, deck, and the craft itself."));
    this.addColor(
      panel,
      "hullColor",
      "Hull wood tint",
      this.hullColors,
      this.selection.cosmeticProfile.hullColorId,
      "#5B3826",
    );
    this.addColor(
      panel,
      "deckColor",
      "Deck wood tint",
      this.deckColors,
      this.selection.cosmeticProfile.secondaryColorId,
      "#9B7650",
    );
    this.addSelect(
      panel,
      "trimColorId",
      "Trim color",
      this.publicConfig?.customization.trimColors ?? TRIM_COLORS,
    );
    this.addSelect(
      panel,
      "boatDefinitionId",
      "Boat",
      definitionOptions(
        this.publicConfig?.boats.definitions,
        "BALANCED_SKIF",
        "Balanced Skiff",
      ),
    );
  }

  private buildSail(panel: HTMLElement) {
    panel.append(
      sectionIntro("Sail", "Cloth color, deployment, and full-cloth art."),
    );
    this.addColor(
      panel,
      "sailColor",
      "Sail base tint",
      this.sailColors,
      this.selection.sailCosmeticProfile.sailColorId,
      "#D9D1BD",
    );
    if (this.publicConfig?.workshop.enableCustomSailUpload !== false) {
      const workshop = this.publicConfig?.workshop;
      this.sailUpload = new SailImageUpload({
        value: this.selection.sailCosmeticProfile.customSail as
          | CustomSailSettings
          | undefined,
        limits: workshop
          ? {
              maximumSourceBytes: workshop.maximumSourceBytes,
              maximumProcessedBytes: workshop.maximumProcessedBytes,
              maximumSourceDimension: workshop.maximumDimensions,
              outputDimension: workshop.outputDimensions,
              thumbnailDimension: workshop.thumbnailDimensions,
            }
          : undefined,
        fitModes: workshop?.availableFitModes as SailImageFit[] | undefined,
        allowedMimeTypes: workshop?.allowedFileFormats,
        recentColorCount: workshop?.recentColorCount,
        enableTintEyeDropper: workshop?.enableEyedropper,
        onChange: (customSail) => {
          if (customSail)
            this.selection.sailCosmeticProfile.customSail = customSail;
          else delete this.selection.sailCosmeticProfile.customSail;
          this.commit();
        },
        onSuccess: () => this.playUi("upload-success"),
        onError: () => this.playUi("upload-error"),
      });
      panel.append(this.sailUpload.element);
    } else {
      const unavailable = document.createElement("small");
      unavailable.className = "workshop-note";
      unavailable.textContent = t(
        "Custom sail uploads are disabled for this server.",
      );
      panel.append(unavailable);
    }
  }

  private buildRigging(panel: HTMLElement) {
    panel.append(
      sectionIntro("Rigging", "Keep ropes readable against sail and sky."),
    );
    this.addColor(
      panel,
      "ropeColor",
      "Rope color",
      this.ropeColors,
      this.selection.sailCosmeticProfile.ropeColorId,
      "#B99568",
    );
  }

  private buildWeapon(panel: HTMLElement) {
    panel.append(sectionIntro("Weapon", "Cannon finish and combat loadout."));
    this.addColor(
      panel,
      "weaponColor",
      "Cannon finish tint",
      this.weaponFinishes,
      this.selection.cosmeticProfile.weaponFinishId,
      "#182732",
    );
    if (this.publicConfig?.workshop.enableCustomColors !== false)
      this.addSelect(
        panel,
        "weaponFinishId",
        "Surface finish",
        this.weaponFinishes,
      );
    this.addSelect(
      panel,
      "weaponDefinitionId",
      "Weapon",
      definitionOptions(
        this.publicConfig?.weapons.definitions,
        "BASIC_CANNON",
        "Deck Cannon",
      ),
    );
    this.addSelect(
      panel,
      "ammunitionDefinitionId",
      "Ammunition",
      definitionOptions(
        this.publicConfig?.ammunition.definitions,
        "STANDARD",
        "Standard",
      ),
    );
  }

  private buildPreview(panel: HTMLElement) {
    panel.append(
      sectionIntro(
        "Preview",
        "Test the working sail in representative conditions.",
      ),
    );
    panel.append(sectionLabel("Sail deployment"), this.sailControls());
    const conditions = document.createElement("div");
    conditions.className = "preview-condition-grid";
    conditions.append(
      selectControl(
        "Sea state",
        Object.keys(this.publicConfig?.ocean.seaStates ?? { normal: {} }),
        (seaState) => this.scene.updateConfiguration({ seaState }),
      ),
      selectControl(
        "Wind strength",
        Object.keys(this.publicConfig?.wind.presets ?? { normal: {} }),
        (windPreset) => this.scene.updateConfiguration({ windPreset }),
      ),
      selectControl(
        "Wind angle",
        ["HEADWIND", "CROSSWIND", "TAILWIND"],
        (windDirection) =>
          this.scene.updateConfiguration({
            windDirection: windDirection as
              | "HEADWIND"
              | "CROSSWIND"
              | "TAILWIND",
          }),
      ),
      selectControl(
        "Lighting",
        ["DAY", "SUNSET", "MOONLIGHT"],
        (lightingPreset) =>
          this.scene.updateConfiguration({
            lightingPreset: lightingPreset as "DAY" | "SUNSET" | "MOONLIGHT",
          }),
      ),
    );
    const autoRotate = document.createElement("label");
    autoRotate.className = "sail-check";
    const autoRotateInput = document.createElement("input");
    autoRotateInput.type = "checkbox";
    autoRotateInput.checked = true;
    autoRotateInput.onchange = () =>
      this.scene.setPreviewAutoRotation(autoRotateInput.checked);
    autoRotate.append(
      autoRotateInput,
      document.createTextNode("Auto-rotate camera"),
    );
    const tools = document.createElement("div");
    tools.className = "preview-workshop-actions";
    tools.append(
      button("Reset camera", () => this.scene.resetPreviewCamera()),
      button("Reset boat", () => this.scene.resetPreviewPosition()),
      button("Stop sailing", () => this.scene.stopPreviewSail()),
    );
    this.stats.className = "workshop-stats";
    this.updateStats();
    panel.append(
      conditions,
      autoRotate,
      tools,
      sectionLabel("Readout"),
      this.stats,
    );
  }

  private addColor(
    panel: HTMLElement,
    key: ColorKey,
    label: string,
    presets: PresetColor[],
    presetId: string,
    fallback: string,
  ) {
    const defaultValue = presetHex(presets, presetId, fallback);
    if (this.publicConfig?.workshop.enableCustomColors === false) {
      const legacyKey =
        key === "hullColor"
          ? "hullColorId"
          : key === "deckColor"
            ? "secondaryColorId"
            : key === "weaponColor"
              ? "weaponFinishId"
              : key === "sailColor"
                ? "sailColorId"
                : "ropeColorId";
      this.addSelect(panel, legacyKey, label, presets);
      return;
    }
    const picker = new ColorPicker({
      label,
      value: this.customColor(key),
      defaultValue,
      presets: colorSwatches(presets),
      recentLimit: this.publicConfig?.workshop.recentColorCount,
      enableEyeDropper: this.publicConfig?.workshop.enableEyedropper,
      onChange: (value) => {
        this.setCustomColor(key, value);
        this.commit();
      },
    });
    this.colorPickers.set(key, picker);
    panel.append(picker.element);
  }

  private addSelect(
    panel: HTMLElement,
    key: string,
    label: string,
    options: Array<{ id: string; displayName: string }>,
  ) {
    const wrapper = document.createElement("label");
    wrapper.className = "workshop-field";
    const caption = document.createElement("span");
    caption.textContent = t(label);
    const select = document.createElement("select");
    select.setAttribute("aria-label", t(label));
    for (const option of options) {
      const item = document.createElement("option");
      item.value = option.id;
      item.textContent = t(option.displayName);
      select.append(item);
    }
    select.value = this.valueFor(key);
    select.onchange = () => {
      this.setValue(key, select.value);
      this.commit();
    };
    wrapper.append(caption, select);
    panel.append(wrapper);
    this.selects.set(key, select);
  }

  private sailControls() {
    const wrapper = document.createElement("div");
    wrapper.className = "sail-state-controls compact-sail-controls";
    for (const [label, state] of [
      ["Furled", "FURLED"],
      ["Half", "HALF"],
      ["Full", "FULL"],
    ] as const) {
      const control = button(label, () => this.scene.setPreviewSail(state));
      control.className = "preset-button";
      wrapper.append(control);
    }
    const sail = button("Sailing demo", () => this.scene.startPreviewSail());
    sail.className = "quiet-action preset-button";
    wrapper.append(sail);
    return wrapper;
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
  }

  private customColor(key: ColorKey) {
    return key === "sailColor" || key === "ropeColor"
      ? this.selection.sailCosmeticProfile[key]
      : this.selection.cosmeticProfile[key];
  }

  private setCustomColor(key: ColorKey, value?: string) {
    const normalized = normalizeHex(value);
    if (key === "sailColor" || key === "ropeColor") {
      if (normalized) this.selection.sailCosmeticProfile[key] = normalized;
      else delete this.selection.sailCosmeticProfile[key];
    } else if (normalized) this.selection.cosmeticProfile[key] = normalized;
    else delete this.selection.cosmeticProfile[key];
  }

  private commit() {
    this.profile.loadout = structuredClone(this.selection);
    this.scene.updateLoadout(this.selection);
    this.profileChanged?.();
    this.updateStats();
    this.saveStatus.textContent = t("Preview updated");
  }

  private save() {
    this.profile.loadout = structuredClone(this.selection);
    this.profileChanged?.();
    this.saveStatus.textContent = t("Saved");
    this.playUi("room-success");
  }

  private setSelection(selection: PlayerLoadoutSelection) {
    this.selection = sanitizePlayerLoadout(selection).loadout;
    this.profile.loadout = structuredClone(this.selection);
    for (const [key, select] of this.selects) select.value = this.valueFor(key);
    this.colorPickers.forEach((picker, key) =>
      picker.setValue(this.customColor(key)),
    );
    this.sailUpload?.setValue(
      this.selection.sailCosmeticProfile.customSail as
        | CustomSailSettings
        | undefined,
    );
    this.scene.updateLoadout(this.selection);
    this.profileChanged?.();
    this.updateStats();
    this.saveStatus.textContent = t("Defaults restored");
  }

  private randomize() {
    const pick = <T extends { value: number }>(items: T[]) =>
      items[Math.floor(Math.random() * items.length)]!.value;
    this.selection.cosmeticProfile.hullColor = numberHex(pick(this.hullColors));
    this.selection.cosmeticProfile.deckColor = numberHex(pick(this.deckColors));
    this.selection.cosmeticProfile.weaponColor = numberHex(
      pick(this.weaponFinishes),
    );
    this.selection.sailCosmeticProfile.sailColor = numberHex(
      pick(this.sailColors),
    );
    this.selection.sailCosmeticProfile.ropeColor = numberHex(
      pick(this.ropeColors),
    );
    this.colorPickers.forEach((picker, key) =>
      picker.setValue(this.customColor(key)),
    );
    this.commit();
    this.saveStatus.textContent = t("Randomized");
  }

  private updateStats() {
    const boat = BOATS.BALANCED_SKIF;
    const weapon = BASIC_CANNON;
    this.stats.replaceChildren();
    for (const [label, value] of [
      ["Speed", boat.maxForwardSpeed / 15],
      ["Handling", boat.turnRate / 1.65],
      ["Hull", boat.maxHealth / 100],
    ] as const) {
      const row = document.createElement("div");
      row.className = "stat-row";
      const name = document.createElement("span");
      name.textContent = t(label);
      const progress = document.createElement("progress");
      progress.max = 1;
      progress.value = Math.min(1, value);
      row.append(name, progress);
      this.stats.append(row);
    }
    const projectile =
      PROJECTILES[
        this.selection.ammunitionDefinitionId as keyof typeof PROJECTILES
      ] ?? PROJECTILES.STANDARD;
    const note = document.createElement("small");
    note.className = "workshop-note";
    note.textContent = `${t(weapon.displayName)} · ${Math.round(weapon.maximumMuzzleSpeed)} m/s · ${t(projectile.displayName)}`;
    this.stats.append(note);
  }

  private showCategory(id: string, tabs: HTMLButtonElement[]) {
    for (const [panelId, panel] of this.panels) panel.hidden = panelId !== id;
    for (const tab of tabs) {
      const selected = tab.id === `workshop-${id}-tab`;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
  }

  private playUi(id: string) {
    this.audio.unlock();
    this.audio.play(id, "ui");
  }
}

function sectionIntro(title: string, text: string) {
  const element = document.createElement("header");
  element.className = "workshop-category-heading";
  const heading = document.createElement("strong");
  heading.textContent = t(title);
  const copy = document.createElement("small");
  copy.textContent = t(text);
  element.append(heading, copy);
  return element;
}

function sectionLabel(text: string) {
  const element = document.createElement("span");
  element.className = "workshop-section-label";
  element.textContent = t(text);
  return element;
}

function button(label: string, action: () => void) {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = t(label);
  element.onclick = action;
  return element;
}

function selectControl(
  label: string,
  values: string[],
  onChange: (value: string) => void,
) {
  const wrapper = document.createElement("label");
  wrapper.className = "workshop-field";
  const caption = document.createElement("span");
  caption.textContent = t(label);
  const select = document.createElement("select");
  select.setAttribute("aria-label", t(label));
  for (const value of values) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = t(
      value
        .toLowerCase()
        .replaceAll("_", " ")
        .replace(/^./, (letter) => letter.toUpperCase()),
    );
    select.append(option);
  }
  select.onchange = () => onChange(select.value);
  wrapper.append(caption, select);
  return wrapper;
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

function numberHex(value: number) {
  return `#${value.toString(16).padStart(6, "0")}`;
}

function presetHex(values: PresetColor[], id: string, fallback: string) {
  const value = values.find((item) => item.id === id)?.value;
  return value === undefined ? fallback : numberHex(value);
}

function colorSwatches(values: PresetColor[]): ColorSwatch[] {
  return values.map((value) => ({
    label: value.displayName,
    value: numberHex(value.value),
  }));
}
