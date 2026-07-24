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
import { languageSelect, t } from "../i18n";
import { BRAND_SLOGAN } from "../styles/brandTokens";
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
  private quickButton = document.createElement("button");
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
    quick: (name: string) => void,
    create: (name: string, settings: NavalRoomSettings) => void,
    join: (name: string, code: string) => void,
    private readonly publicConfig: PublicGameConfig | undefined,
    private readonly profile: LocalPlayerProfile,
    private readonly profileChanged?: () => void,
    private readonly mobile = false,
  ) {
    this.element.className = "lobby";
    this.element.dataset.mobileLobby = String(mobile);
    this.scene = new MenuScene(
      this.element,
      profile?.loadout,
      publicConfig,
      profile?.accessibilitySettings.reducedMotion,
      mobile,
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
    eyebrow.textContent = t("Valparaíso · cursed naval arena");
    const title = document.createElement("h1");
    title.textContent = "A PIQUE";
    const subtitle = document.createElement("strong");
    subtitle.className = "menu-subtitle";
    subtitle.textContent = t("Rust, black water, and bad decisions");
    const intro = document.createElement("p");
    intro.textContent = BRAND_SLOGAN;
    this.name.placeholder = t("Captain name");
    this.name.value = initialName;
    this.name.maxLength = 20;
    this.name.setAttribute("aria-label", t("Captain name"));
    this.code.placeholder = t("ROOM CODE");
    this.code.maxLength = 6;
    this.code.value = initialCode;
    this.code.setAttribute("aria-label", t("Room code"));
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
      option.textContent = `${t(`${key[0]!.toUpperCase()}${key.slice(1)}`)} ${t("sea")} · ${Math.round(value.turbulence * 100)}%`;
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
      option.textContent = `${t(`${key[0]!.toUpperCase()}${key.slice(1)}`)} ${t("wind")} · ${value.minimumSpeed.toFixed(0)}–${value.maximumSpeed.toFixed(0)} m/s`;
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
    this.mapSize.setAttribute("aria-label", t("Map size in metres"));
    this.mapSize.className = "compact-input";
    this.name.className = "wide-input";
    this.code.className = "room-input";
    this.quickButton.textContent = t("Quick Sail");
    this.quickButton.dataset.action = "quick-sail";
    this.createButton.textContent = t("Create Custom Match");
    this.joinButton.textContent = t("Join Arena");
    this.quickButton.className = "primary-action quick-sail-action";
    this.createButton.className = "secondary-action";
    this.joinButton.className = "secondary-action";
    for (const button of [
      this.quickButton,
      this.createButton,
      this.joinButton,
    ]) {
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
    this.quickButton.onclick = () => {
      const name = validateDisplayName(this.name.value);
      if (!name.ok) return this.showError(name.error);
      quick(name.value);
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
    controls.innerHTML = `<span class="keycap">W</span><span class="keycap">S</span> ${t("throttle")} · <span class="keycap">A</span><span class="keycap">D</span> ${t("steer")} · <span class="keycap mouse-key">LMB</span> ${t("aim & fire")}`;
    const mobileControls = document.createElement("small");
    mobileControls.className = "control-hint mobile-control-hint";
    mobileControls.textContent = t(
      "Left thumb: sail + steer · Right thumb: aim, charge, release",
    );
    const nameLabel = document.createElement("span");
    nameLabel.className = "form-label";
    nameLabel.textContent = t("Captain");
    const settings = document.createElement("div");
    settings.className = "lobby-settings";
    settings.append(
      this.presetField(
        t("Sea conditions"),
        Object.entries(presets).map(([id, value]) => ({
          id,
          label: `${t(`${id[0]!.toUpperCase()}${id.slice(1)}`)} · ${Math.round(value.turbulence * 100)}%`,
        })),
        this.preset,
        (id) => this.scene.updateConfiguration({ seaState: id }),
      ),
      this.presetField(
        t("Wind"),
        Object.entries(winds).map(([id, value]) => ({
          id,
          label: `${t(`${id[0]!.toUpperCase()}${id.slice(1)}`)} · ${value.minimumSpeed.toFixed(0)}–${value.maximumSpeed.toFixed(0)}`,
        })),
        this.windPreset,
        (id) => this.scene.updateConfiguration({ windPreset: id }),
      ),
      this.mapSize,
    );
    const customMatch = disclosure(t("Custom Match"));
    customMatch.classList.add("lobby-disclosure");
    customMatch.append(settings, this.createButton);
    const joinRoom = disclosure(t("Join Room"));
    joinRoom.classList.add("lobby-disclosure");
    joinRoom.open = Boolean(initialCode);
    const joinLabel = document.createElement("span");
    joinLabel.className = "form-label";
    joinLabel.textContent = t("Room code");
    joinRoom.append(joinLabel, this.code, this.joinButton);
    const divider = document.createElement("div");
    divider.className = "lobby-divider";
    const menuActions = document.createElement("nav");
    menuActions.className = "menu-actions";
    menuActions.setAttribute("aria-label", t("Main menu"));
    const howTo = button(t("How to Play"), () => howDialog.showModal());
    const settingsButton = button(t("Settings"), () =>
      settingsDialog.showModal(),
    );
    const credits = button(t("Credits & Licenses"), () =>
      creditsDialog.showModal(),
    );
    const howDialog = this.infoDialog(
      t("How to Play"),
      "Raise and lower sails with Q and E. Use W/S to row, A/D to steer, and hold the primary mouse button to charge the cannon. Read the wind instrument, keep clear of islands, and use the tactical chart to track the arena.",
    );
    const creditsDialog = this.infoDialog(
      t("Credits & Licenses"),
      "A Pique uses selected CC0 and OFL assets. Runtime provenance and modifications are documented in THIRD_PARTY_ASSETS.md.",
    );
    const settingsDialog = this.settingsDialog();
    menuActions.append(howTo, settingsButton, credits);
    card.append(
      eyebrow,
      title,
      subtitle,
      intro,
      menuActions,
      nameLabel,
      this.name,
      this.quickButton,
      divider,
      customMatch,
      joinRoom,
      this.error,
      controls,
      mobileControls,
    );
    card.classList.add("menu-play-card");
    this.workshop.element.classList.add("menu-workshop-card");
    this.workshop.element.hidden = true;
    const tabs = document.createElement("nav");
    tabs.className = "menu-tabs";
    tabs.setAttribute("aria-label", t("Captain menu"));
    const playTab = button(t("Play"), () => showTab("play"));
    const workshopTab = button(t("Captain’s Workshop"), () =>
      showTab("workshop"),
    );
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
    this.quickButton.disabled = value;
    this.createButton.disabled = value;
    this.joinButton.disabled = value;
    this.error.textContent = value ? t("Connecting…") : "";
  }
  showError(message: string) {
    this.setConnecting(false);
    this.error.textContent = t(message);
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
    caption.textContent = t(label);
    const choices = document.createElement("div");
    choices.className = "lobby-preset-choices";
    for (const option of options) {
      const choice = document.createElement("button");
      choice.type = "button";
      choice.className = "lobby-preset-button";
      choice.textContent = t(option.label);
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
    heading.textContent = t(title);
    const body = document.createElement("p");
    body.textContent = t(copy);
    const close = button(t("Return to chart"), () => dialog.close());
    close.className = "primary-action";
    dialog.append(heading, body, close);
    return dialog;
  }

  private settingsDialog() {
    const dialog = document.createElement("dialog");
    dialog.className = "menu-dialog settings-dialog";
    const heading = document.createElement("h2");
    heading.textContent = t("Captain’s Settings");
    dialog.append(heading);
    if (this.profile) {
      const master = range(
        t("Master volume"),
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
        t("Effects volume"),
        this.profile.audioSettings.effectsVolume,
        (value) => {
          this.profile!.audioSettings.effectsVolume = value;
          this.audio.setEffectsVolume(value);
          this.profileChanged?.();
        },
      );
      const opacity = range(
        t("Minimap opacity"),
        this.profile.minimapSettings.opacity,
        (value) => {
          this.profile!.minimapSettings.opacity = value;
          this.profileChanged?.();
        },
      );
      const orientation = document.createElement("select");
      orientation.innerHTML = `<option value="HEADING_UP">${t("Heading up")}</option><option value="NORTH_UP">${t("North up")}</option>`;
      orientation.value = this.profile.minimapSettings.orientation;
      orientation.onchange = () => {
        this.profile!.minimapSettings.orientation =
          orientation.value === "NORTH_UP" ? "NORTH_UP" : "HEADING_UP";
        this.profileChanged?.();
      };
      const orientationField = field(t("Minimap orientation"), orientation);
      const reduced = checkbox(
        t("Reduced motion"),
        this.profile.accessibilitySettings.reducedMotion,
        (value) => {
          this.profile!.accessibilitySettings.reducedMotion = value;
          this.scene.setReducedMotion(value);
          this.profileChanged?.();
        },
      );
      const contrast = checkbox(
        t("High-contrast instruments"),
        this.profile.accessibilitySettings.highContrast,
        (value) => {
          this.profile!.accessibilitySettings.highContrast = value;
          this.element.classList.toggle("high-contrast", value);
          this.profileChanged?.();
        },
      );
      const mobileHeading = document.createElement("h3");
      mobileHeading.className = "settings-section-heading";
      mobileHeading.textContent = t("Touch deck");
      const mobileLayout = document.createElement("select");
      mobileLayout.innerHTML = `<option value="STANDARD">${t("Standard control layout")}</option><option value="LEFT_HANDED">${t("Left-handed control layout")}</option>`;
      mobileLayout.value = this.profile.mobileControls.layout;
      mobileLayout.onchange = () => {
        this.profile!.mobileControls.layout =
          mobileLayout.value === "LEFT_HANDED" ? "LEFT_HANDED" : "STANDARD";
        this.profileChanged?.();
      };
      const touchLayout = field(t("Control layout"), mobileLayout);
      const touchScale = boundedRange(
        t("Control scale"),
        this.profile.mobileControls.uiScale,
        0.85,
        1.25,
        (value) => {
          this.profile!.mobileControls.uiScale = value;
          this.profileChanged?.();
        },
      );
      const touchOpacity = boundedRange(
        t("Control opacity"),
        this.profile.mobileControls.opacity,
        0.45,
        1,
        (value) => {
          this.profile!.mobileControls.opacity = value;
          this.profileChanged?.();
        },
      );
      const touchSensitivity = boundedRange(
        t("Aim sensitivity"),
        this.profile.mobileControls.aimSensitivity,
        0.5,
        1.5,
        (value) => {
          this.profile!.mobileControls.aimSensitivity = value;
          this.profileChanged?.();
        },
      );
      const haptics = checkbox(
        t("Touch haptics"),
        this.profile.mobileControls.hapticsEnabled,
        (value) => {
          this.profile!.mobileControls.hapticsEnabled = value;
          this.profileChanged?.();
        },
      );
      const autoFullscreen = checkbox(
        t("Request landscape fullscreen"),
        this.profile.mobileControls.autoFullscreen,
        (value) => {
          this.profile!.mobileControls.autoFullscreen = value;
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
        mobileHeading,
        touchLayout,
        touchScale,
        touchOpacity,
        touchSensitivity,
        haptics,
        autoFullscreen,
      );
    }
    const language = field(t("Language"), languageSelect());
    dialog.append(language);
    const close = button(t("Save and close"), () => dialog.close());
    close.className = "primary-action";
    dialog.append(close);
    return dialog;
  }
}

function disclosure(label: string) {
  const details = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = label;
  details.append(summary);
  return details;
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

function boundedRange(
  label: string,
  value: number,
  minimum: number,
  maximum: number,
  change: (value: number) => void,
) {
  const input = document.createElement("input");
  input.type = "range";
  input.min = String(minimum);
  input.max = String(maximum);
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
