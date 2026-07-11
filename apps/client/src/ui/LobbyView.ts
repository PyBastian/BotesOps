import {
  normalizeRoomCode,
  validateDisplayName,
  validateRoomCode,
  type NavalRoomSettings,
} from "@game/protocol";
import type { PublicGameConfig } from "@game/config/public";
import { AudioManager } from "../assets/AudioManager";
const FALLBACK_PRESETS = { calm: 0.15, normal: 0.45, rough: 0.7, storm: 1 } as const;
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
  constructor(
    initialCode: string,
    initialName: string,
    create: (name: string, settings: NavalRoomSettings) => void,
    join: (name: string, code: string) => void,
    private readonly publicConfig?: PublicGameConfig,
  ) {
    this.element.className = "lobby";
    const card = document.createElement("div");
    card.className = "lobby-card";
    const eyebrow = document.createElement("span");
    eyebrow.className = "eyebrow";
    eyebrow.textContent = "Tidefire · naval arena";
    const title = document.createElement("h1");
    title.textContent = "Tidefire";
    const intro = document.createElement("p");
    intro.textContent =
      "Free-roam rough water, practice your cannon, and explore with your crew.";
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
    const presets = publicConfig?.ocean.seaStates ?? Object.fromEntries(Object.entries(FALLBACK_PRESETS).map(([id, turbulence]) => [id, { turbulence, amplitudeMultiplier: 1, speedMultiplier: 1 }]));
    for (const [key, value] of Object.entries(presets)) {
      const option = document.createElement("option");
      option.value = key;
      option.textContent = `${key[0]!.toUpperCase()}${key.slice(1)} sea · ${Math.round(value.turbulence * 100)}%`;
      this.preset.append(option);
    }
    this.preset.value = publicConfig?.ocean.seaStates.normal ? "normal" : Object.keys(presets)[0] ?? "normal";
    this.preset.setAttribute("aria-label", "Sea conditions");
    const winds = publicConfig?.wind.presets ?? { normal: { minimumSpeed: 4, maximumSpeed: 8 } };
    for (const [key, value] of Object.entries(winds)) {
      const option = document.createElement("option");
      option.value = key;
      option.textContent = `${key[0]!.toUpperCase()}${key.slice(1)} wind · ${value.minimumSpeed.toFixed(0)}–${value.maximumSpeed.toFixed(0)} m/s`;
      this.windPreset.append(option);
    }
    this.windPreset.value = publicConfig?.wind.preset ?? Object.keys(winds)[0] ?? "normal";
    this.windPreset.setAttribute("aria-label", "Wind preset");
    this.mapSize.type = "number";
    this.mapSize.min = String(publicConfig?.map.minimumSize ?? 120);
    this.mapSize.max = String(publicConfig?.map.maximumSize ?? 600);
    this.mapSize.value = String(publicConfig?.map.presets.standard?.size ?? 300);
    this.mapSize.setAttribute("aria-label", "Map size in metres");
    this.mapSize.className = "compact-input";
    this.name.className = "wide-input";
    this.code.className = "room-input";
    this.preset.className = "wide-input";
    this.createButton.textContent = "Customize & launch";
    this.joinButton.textContent = "Customize & join";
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
    this.createButton.onclick = () => {
      const name = validateDisplayName(this.name.value);
      if (!name.ok) return this.showError(name.error);
      create(name.value, {
        mapSize: Number(this.mapSize.value),
        seaState: this.preset.value,
        windPreset: this.windPreset.value,
        islandCoverage: publicConfig?.map.presets.standard?.islandCoverage ?? 0.1,
      });
    };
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
    controls.innerHTML = '<span class="keycap">W</span><span class="keycap">S</span> throttle · <span class="keycap">A</span><span class="keycap">D</span> steer · <span class="keycap mouse-key">LMB</span> aim & fire';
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
    settings.append(this.preset, this.windPreset, this.mapSize);
    const divider = document.createElement("div");
    divider.className = "lobby-divider";
    card.append(
      eyebrow,
      title,
      intro,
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
    this.element.append(card);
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
}
