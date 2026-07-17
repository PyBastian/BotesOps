import type { Room } from "@colyseus/sdk";
import { Callbacks } from "@colyseus/sdk";
import {
  NAVAL_SERVER_MESSAGE,
  type LoadoutSanitizedMessage,
  type PlayerLoadoutSelection,
  type WorldState,
} from "@game/protocol";
import { CustomizationPreviewRenderer } from "../rendering/CustomizationPreviewRenderer";
import { t } from "../i18n";

export class RoomStagingView {
  readonly element = document.createElement("section");
  private readonly players = document.createElement("div");
  private readonly notice = document.createElement("p");
  private readonly preview: CustomizationPreviewRenderer;
  private readonly disposers: (() => void)[] = [];

  constructor(
    room: Room<WorldState>,
    name: string,
    loadout: PlayerLoadoutSelection,
    enter: () => void,
    leave: () => void,
  ) {
    this.element.className = "staging-shell";
    this.element.dataset.roomStaging = "true";
    const header = document.createElement("header");
    header.className = "staging-header";
    const heading = document.createElement("div");
    const roomLabel = document.createElement("span");
    roomLabel.className = "eyebrow";
    roomLabel.textContent = t("Private room · {room}", { room: room.roomId });
    const title = document.createElement("h1");
    title.textContent = t("Ready room");
    const description = document.createElement("p");
    description.textContent = t(
      "Check your loadout, then enter the arena when you are ready.",
    );
    heading.append(roomLabel, title, description);
    header.append(heading);
    const back = button(t("Leave room"), leave);
    back.className = "quiet-action";
    header.append(back);
    const previewHost = document.createElement("div");
    previewHost.className = "staging-preview";
    previewHost.dataset.stagingPreview = "true";
    this.preview = new CustomizationPreviewRenderer(
      previewHost,
      loadout,
      undefined,
    );
    const panel = document.createElement("aside");
    panel.className = "staging-panel";
    const summary = document.createElement("div");
    summary.className = "room-summary-card";
    const summaryLabel = document.createElement("span");
    summaryLabel.className = "workshop-section-label";
    summaryLabel.textContent = t("Room settings");
    const summaryTitle = document.createElement("strong");
    summaryTitle.textContent = t("{size}m arena", { size: room.state.mapSize });
    const summaryWeather = document.createElement("span");
    summaryWeather.textContent = t(
      "{wind} wind · {sea}% sea · {islands} islands",
      {
        wind: displayPreset(room.state.windPreset),
        sea: Math.round(room.state.turbulence * 100),
        islands: room.state.islands.length,
      },
    );
    const summaryCaptain = document.createElement("span");
    summaryCaptain.textContent = t("Captain {name}", { name });
    summary.append(summaryLabel, summaryTitle, summaryWeather, summaryCaptain);
    this.players.className = "staging-players";
    const ready = button(t("Enter Arena"), enter);
    ready.className = "primary-action continue-action";
    ready.dataset.control = "enter-arena";
    this.notice.className = "form-error staging-notice";
    const current = room.state.players.get(room.sessionId);
    if (
      current &&
      (current.hullColorId !== loadout.cosmeticProfile.hullColorId ||
        current.weaponFinishId !== loadout.cosmeticProfile.weaponFinishId)
    )
      this.notice.textContent = t(
        "The server adjusted one or more unavailable selections.",
      );
    panel.append(summary, this.players, this.notice, ready);
    this.element.append(header, previewHost, panel);
    this.renderPlayers(room);
    const callbacks = Callbacks.get(room);
    this.disposers.push(
      callbacks.onAdd("players", () => this.renderPlayers(room)),
    );
    this.disposers.push(
      callbacks.onRemove("players", () => this.renderPlayers(room)),
    );
    this.disposers.push(
      room.onMessage(
        NAVAL_SERVER_MESSAGE.LOADOUT_SANITIZED,
        (message: LoadoutSanitizedMessage) => {
          if (message.changed)
            this.notice.textContent = t(
              "The server adjusted one or more unavailable selections.",
            );
        },
      ),
    );
  }

  dispose() {
    this.disposers.splice(0).forEach((dispose) => dispose());
    this.preview.dispose();
    this.element.remove();
  }

  private renderPlayers(room: Room<WorldState>) {
    this.players.replaceChildren();
    const heading = document.createElement("span");
    heading.className = "workshop-section-label";
    heading.textContent = t(
      room.state.players.size === 1
        ? "{count} captain connected"
        : "{count} captains connected",
      { count: room.state.players.size },
    );
    this.players.append(heading);
    for (const player of room.state.players.values()) {
      const row = document.createElement("div");
      row.className = "staging-player";
      const swatch = document.createElement("span");
      swatch.className = "player-swatch";
      swatch.style.background = `#${player.color.toString(16).padStart(6, "0")}`;
      const displayName = document.createElement("strong");
      displayName.textContent = player.displayName;
      const status = document.createElement("small");
      status.textContent =
        player.id === room.sessionId ? t("You · ready") : t("Connected");
      row.append(swatch, displayName, status);
      this.players.append(row);
    }
  }
}

function button(label: string, action: () => void) {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = label;
  element.onclick = action;
  return element;
}

function displayPreset(value: string) {
  return t(value.replace(/^./, (letter) => letter.toUpperCase()));
}
