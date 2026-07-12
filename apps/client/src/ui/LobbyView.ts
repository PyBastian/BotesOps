import {
  normalizeRoomCode,
  validateDisplayName,
  validateRoomCode,
  type NavalRoomSettings,
} from "@game/protocol";
import type { PublicGameConfig } from "@game/config/public";
import { AudioManager } from "../assets/AudioManager";
import type { LocalPlayerProfile } from "../profile/PlayerProfile";
import { WorkshopPanel } from "./CustomizationView";
import { MenuScene } from "./MenuScene";
const FALLBACK_PRESETS = {
  calm: 0.15,
  normal: 0.45,
  rough: 0.7,
  chaotic: 0.85,
  storm: 1,
} as const;
export class LobbyView {
  readonly element = document.createElement("section");
  private name = document.createElement("input");
  private code = document.createElement("input");
  private error = document.createElement("p");
  private createButton = document.createElement("button");
  private joinButton = document.createElement("button");
  private preset = document.createElement("select");
  private windPreset = document.createElement("select");
  private mapSize = document.createElement("input");
  private audio = new AudioManager();
  private scene: MenuScene;
  private workshop: WorkshopPanel;
  constructor(
    initialCode: string,
    initialName: string,
    create: (name: string, settings: NavalRoomSettings) => void,
    join: (name: string, code: string) => void,
    private readonly publicConfig: PublicGameConfig | undefined,
    private readonly profile: LocalPlayerProfile,
    private readonly profileChanged?: () => void,
  ) {
    this.element.className = "lobby";
    this.scene = new MenuScene(
      this.element,
      profile?.loadout,
      publicConfig,
      profile?.accessibilitySettings.reducedMotion,
    );
    this.workshop = new WorkshopPanel(
      profile,
      this.scene,
      publicConfig,
      profileChanged,
    );
    if (profile) {
      this.audio.setMasterVolume(
        profile.audioSettings.muted ? 0 : profile.audioSettings.masterVolume,
      );
      this.audio.setEffectsVolume(profile.audioSettings.effectsVolume);
      this.audio.setUiVolume(profile.audioSettings.uiVolume);
      this.element.classList.toggle(
        "high-contrast",
        profile.accessibilitySettings.highContrast,
      );
    }
    const card = document.createElement("div");
    card.className = "lobby-card";
    const eyebrow = document.createElement("span");
    eyebrow.className = "eyebrow";
    eyebrow.textContent = "Tidefire · naval arena";
    const title = document.createElement("h1");
    title.textContent = "TIDEFIRE";
    const subtitle = document.createElement("strong");
    subtitle.className = "menu-subtitle";
    subtitle.textContent = "A Renaissance Dark-Fantasy Naval Arena";
    const intro = document.createElement("p");
    intro.textContent =
      "Master the wind. Command the cannon. Survive the cursed sea.";
    this.name.placeholder = "Captain name";
    this.name.value = initialName;
    this.name.maxLength = 20;
    this.name.setAttribute("aria-label", "Captain name");
    this.code.placeholder = "ROOM CODE";
    this.code.maxLength = 6;
    this.code.value = initialCode;
    this.code.setAttribute("aria-label", "Room code");
    this.code.oninput = () =>
      (this.code.value = normalizeRoomCode(this.code.value));
    const presets =
      publicConfig?.ocean.seaStates ??
      Object.fromEntries(
        Object.entries(FALLBACK_PRESETS).map(([id, turbulence]) => [
          id,
          { turbulence, amplitudeMultiplier: 1, speedMultiplier: 1 },
        ]),
      );
    for (const [key, value] of Object.entries(presets)) {
      const option = document.createElement("option");
      option.value = key;
      option.textContent = `${key[0]!.toUpperCase()}${key.slice(1)} sea · ${Math.round(value.turbulence * 100)}%`;
      this.preset.append(option);
    }
    this.preset.value = publicConfig?.ocean.seaStates.normal
      ? "normal"
      : (Object.keys(presets)[0] ?? "normal");
    const winds = publicConfig?.wind.presets ?? {
      normal: { minimumSpeed: 4, maximumSpeed: 8 },
    };
    for (const [key, value] of Object.entries(winds)) {
      const option = document.createElement("option");
      option.value = key;
      option.textContent = `${key[0]!.toUpperCase()}${key.slice(1)} wind · ${value.minimumSpeed.toFixed(0)}–${value.maximumSpeed.toFixed(0)} m/s`;
      this.windPreset.append(option);
    }
    this.windPreset.value =
      publicConfig?.wind.preset ?? Object.keys(winds)[0] ?? "normal";
    this.mapSize.type = "number";
    this.mapSize.min = String(publicConfig?.map.minimumSize ?? 120);
    this.mapSize.max = String(publicConfig?.map.maximumSize ?? 600);
    this.mapSize.value = String(
      publicConfig?.map.presets.standard?.size ?? 300,
    );
    this.mapSize.setAttribute("aria-label", "Map size in metres");
    this.mapSize.className = "compact-input";
    this.name.className = "wide-input";
    this.code.className = "room-input";
    this.createButton.textContent = "Create Private Arena";
    this.joinButton.textContent = "Join Arena";
    this.createButton.className = "primary-action";
    this.joinButton.className = "secondary-action";
    for (const button of [this.createButton, this.joinButton]) {
      button.onpointerenter = () => {
        this.audio.unlock();
        this.audio.play("ui-hover", "ui");
      };
      button.addEventListener("click", () => {
        this.audio.unlock();
        this.audio.play("ui-click", "ui");
      });
    }
    const createArena = () => {
      const name = validateDisplayName(this.name.value);
      if (!name.ok) return this.showError(name.error);
      create(name.value, {
        mapSize: Number(this.mapSize.value),
        seaState: this.preset.value,
        windPreset: this.windPreset.value,
        islandCoverage:
          publicConfig?.map.presets.standard?.islandCoverage ?? 0.1,
      });
    };
    this.createButton.onclick = createArena;
    this.joinButton.onclick = () => {
      const name = validateDisplayName(this.name.value),
        code = validateRoomCode(this.code.value);
      if (!name.ok) return this.showError(name.error);
      if (!code.ok) return this.showError(code.error);
      join(name.value, code.value);
    };
    this.error.className = "form-error";
    this.error.role = "alert";
    const controls = document.createElement("small");
    controls.className = "control-hint";
    controls.innerHTML =
      '<span class="keycap">W</span><span class="keycap">S</span> throttle · <span class="keycap">A</span><span class="keycap">D</span> steer · <span class="keycap mouse-key">LMB</span> aim & fire';
    const createLabel = document.createElement("span");
    createLabel.className = "form-label";
    createLabel.textContent = "New patrol";
    const joinLabel = document.createElement("span");
    joinLabel.className = "form-label";
    joinLabel.textContent = "Join by room code";
    const publicLabel = document.createElement("span");
    publicLabel.className = "form-label public-server-label";
    publicLabel.textContent = "Public servers";
    const publicServers = document.createElement("button");
    publicServers.type = "button";
    publicServers.className = "secondary-action public-server-button";
    publicServers.disabled = true;
    publicServers.textContent = "Coming later · no public rooms yet";
    const settings = document.createElement("div");
    settings.className = "lobby-settings";
    settings.append(
      this.presetField(
        "Sea conditions",
        Object.entries(presets).map(([id, value]) => ({
          id,
          label: `${id[0]!.toUpperCase()}${id.slice(1)} · ${Math.round(value.turbulence * 100)}%`,
        })),
        this.preset,
        (id) => this.scene.updateConfiguration({ seaState: id }),
      ),
      this.presetField(
        "Wind",
        Object.entries(winds).map(([id, value]) => ({
          id,
          label: `${id[0]!.toUpperCase()}${id.slice(1)} · ${value.minimumSpeed.toFixed(0)}–${value.maximumSpeed.toFixed(0)}`,
        })),
        this.windPreset,
        (id) => this.scene.updateConfiguration({ windPreset: id }),
      ),
      this.mapSize,
    );
    const divider = document.createElement("div");
    divider.className = "lobby-divider";
    const menuActions = document.createElement("nav");
    menuActions.className = "menu-actions";
    menuActions.setAttribute("aria-label", "Main menu");
    const howTo = button("How to Play", () => howDialog.showModal());
    const settingsButton = button("Settings", () => settingsDialog.showModal());
    const credits = button("Credits & Licenses", () =>
      creditsDialog.showModal(),
    );
    const howDialog = this.infoDialog(
      "How to Play",
      "Raise and lower sails with Q and E. Use W/S to row, A/D to steer, and hold the primary mouse button to charge the cannon. Read the wind instrument, keep clear of islands, and use the tactical chart to track the arena.",
    );
    const creditsDialog = this.infoDialog(
      "Credits & Licenses",
      "Tidefire uses selected CC0 assets from Kenney’s Watercraft, Pirate, UI Audio, Interface Sounds, and Impact Sounds packs. Runtime provenance and modifications are documented in THIRD_PARTY_ASSETS.md.",
    );
    const settingsDialog = this.settingsDialog();
    menuActions.append(howTo, settingsButton, credits);
    card.append(
      eyebrow,
      title,
      subtitle,
      intro,
      menuActions,
      createLabel,
      this.name,
      settings,
      this.createButton,
      divider,
      joinLabel,
      this.code,
      this.joinButton,
      publicLabel,
      publicServers,
      this.error,
      controls,
    );
    card.classList.add("menu-play-card");
    this.workshop.element.classList.add("menu-workshop-card");
    this.workshop.element.hidden = true;
    const tabs = document.createElement("nav");
    tabs.className = "menu-tabs";
    tabs.setAttribute("aria-label", "Captain menu");
    const playTab = button("Play", () => showTab("play"));
    const workshopTab = button("Captain’s Workshop", () => showTab("workshop"));
    playTab.className = "menu-tab selected";
    workshopTab.className = "menu-tab";
    tabs.append(playTab, workshopTab);
    const content = document.createElement("div");
    content.className = "menu-tab-content";
    content.append(card, this.workshop.element);
    const panel = document.createElement("aside");
    panel.className = "menu-panel";
    panel.append(tabs, content);
    const showTab = (tab: "play" | "workshop") => {
      const playVisible = tab === "play";
      card.hidden = !playVisible;
      this.workshop.element.hidden = playVisible;
      playTab.classList.toggle("selected", playVisible);
      workshopTab.classList.toggle("selected", !playVisible);
      (playVisible ? playTab : workshopTab).focus({ preventScroll: true });
    };
    this.element.append(panel, howDialog, settingsDialog, creditsDialog);
  }
  setConnecting(value: boolean) {
    this.createButton.disabled = value;
    this.joinButton.disabled = value;
    this.error.textContent = value ? "Connecting…" : "";
  }
  showError(message: string) {
    this.setConnecting(false);
    this.error.textContent = message;
  }

  dispose() {
    this.scene.dispose();
    this.workshop.dispose();
    this.audio.dispose();
    this.element.remove();
  }

  private presetField(
    label: string,
    options: Array<{ id: string; label: string }>,
    select: HTMLSelectElement,
    onChange: (id: string) => void,
  ) {
    const field = document.createElement("div");
    field.className = "lobby-preset-field";
    const caption = document.createElement("span");
    caption.className = "form-label";
    caption.textContent = label;
    const choices = document.createElement("div");
    choices.className = "lobby-preset-choices";
    for (const option of options) {
      const choice = document.createElement("button");
      choice.type = "button";
      choice.className = "lobby-preset-button";
      choice.textContent = option.label;
      choice.setAttribute("aria-pressed", String(select.value === option.id));
      choice.onclick = () => {
        select.value = option.id;
        choices.querySelectorAll("button").forEach((item) => {
          const selected = item === choice;
          item.classList.toggle("selected", selected);
          item.setAttribute("aria-pressed", String(selected));
        });
        onChange(option.id);
      };
      if (select.value === option.id) choice.classList.add("selected");
      choices.append(choice);
    }
    field.append(caption, choices);
    return field;
  }

  private infoDialog(title: string, copy: string) {
    const dialog = document.createElement("dialog");
    dialog.className = "menu-dialog";
    const heading = document.createElement("h2");
    heading.textContent = title;
    const body = document.createElement("p");
    body.textContent = copy;
    const close = button("Return to chart", () => dialog.close());
    close.className = "primary-action";
    dialog.append(heading, body, close);
    return dialog;
  }

  private settingsDialog() {
    const dialog = document.createElement("dialog");
    dialog.className = "menu-dialog settings-dialog";
    const heading = document.createElement("h2");
    heading.textContent = "Captain’s Settings";
    dialog.append(heading);
    if (this.profile) {
      const master = range(
        "Master volume",
        this.profile.audioSettings.masterVolume,
        (value) => {
          this.profile!.audioSettings.masterVolume = value;
          this.audio.setMasterVolume(
            this.profile!.audioSettings.muted ? 0 : value,
          );
          this.profileChanged?.();
        },
      );
      const effects = range(
        "Effects volume",
        this.profile.audioSettings.effectsVolume,
        (value) => {
          this.profile!.audioSettings.effectsVolume = value;
          this.audio.setEffectsVolume(value);
          this.profileChanged?.();
        },
      );
      const opacity = range(
        "Minimap opacity",
        this.profile.minimapSettings.opacity,
        (value) => {
          this.profile!.minimapSettings.opacity = value;
          this.profileChanged?.();
        },
      );
      const orientation = document.createElement("select");
      orientation.innerHTML =
        '<option value="HEADING_UP">Heading up</option><option value="NORTH_UP">North up</option>';
      orientation.value = this.profile.minimapSettings.orientation;
      orientation.onchange = () => {
        this.profile!.minimapSettings.orientation =
          orientation.value === "NORTH_UP" ? "NORTH_UP" : "HEADING_UP";
        this.profileChanged?.();
      };
      const orientationField = field("Minimap orientation", orientation);
      const reduced = checkbox(
        "Reduced motion",
        this.profile.accessibilitySettings.reducedMotion,
        (value) => {
          this.profile!.accessibilitySettings.reducedMotion = value;
          this.scene.setReducedMotion(value);
          this.profileChanged?.();
        },
      );
      const contrast = checkbox(
        "High-contrast instruments",
        this.profile.accessibilitySettings.highContrast,
        (value) => {
          this.profile!.accessibilitySettings.highContrast = value;
          this.element.classList.toggle("high-contrast", value);
          this.profileChanged?.();
        },
      );
      dialog.append(
        master,
        effects,
        opacity,
        orientationField,
        reduced,
        contrast,
      );
    }
    const close = button("Save and close", () => dialog.close());
    close.className = "primary-action";
    dialog.append(close);
    return dialog;
  }
}

function button(label: string, action: () => void) {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = label;
  element.onclick = action;
  return element;
}

function field(label: string, control: HTMLElement) {
  const wrapper = document.createElement("label");
  wrapper.className = "settings-field";
  const text = document.createElement("span");
  text.textContent = label;
  wrapper.append(text, control);
  return wrapper;
}

function range(label: string, value: number, change: (value: number) => void) {
  const input = document.createElement("input");
  input.type = "range";
  input.min = "0";
  input.max = "1";
  input.step = "0.05";
  input.value = String(value);
  input.oninput = () => change(Number(input.value));
  return field(label, input);
}

function checkbox(
  label: string,
  checked: boolean,
  change: (value: boolean) => void,
) {
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = checked;
  input.onchange = () => change(input.checked);
  return field(label, input);
}
