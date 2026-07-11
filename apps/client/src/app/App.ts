import type { Room } from "@colyseus/sdk";
import type { PublicGameConfig } from "@game/config/public";
import type {
  NavalRoomSettings,
  PlayerLoadoutSelection,
  WorldState,
} from "@game/protocol";
import { validateRoomCode } from "@game/protocol";
import { CustomizationView } from "../ui/CustomizationView";
import { LobbyView } from "../ui/LobbyView";
import { RoomStagingView } from "../ui/RoomStagingView";
import { NetworkClient } from "../network/NetworkClient";
import { RoomConnection } from "../network/RoomConnection";
import { ReconnectionManager } from "../network/ReconnectionManager";
import { GameSession } from "../game/GameSession";
import {
  loadPlayerProfile,
  savePlayerProfile,
  type LocalPlayerProfile,
} from "../profile/PlayerProfile";
import type { AppState } from "./AppState";
import { loadPublicConfig } from "./publicConfig";

type RoomRequest = {
  action: "CREATE" | "JOIN";
  name: string;
  code?: string;
  settings?: NavalRoomSettings;
};

export class App {
  private state: AppState = { type: "LOBBY" };
  private network = new NetworkClient();
  private connection = new RoomConnection(this.network);
  private reconnect = new ReconnectionManager();
  private lobby?: LobbyView;
  private workshop?: CustomizationView;
  private staging?: RoomStagingView;
  private session?: GameSession;
  private busy = false;
  private profile: LocalPlayerProfile = loadPlayerProfile();
  private publicConfig?: PublicGameConfig;

  constructor(private root: HTMLElement) {}

  async start() {
    try {
      this.publicConfig = (await loadPublicConfig()).config;
    } catch (error) {
      if (import.meta.env.DEV)
        console.warn("Using client fallback configuration", error);
    }
    const saved = this.reconnect.load();
    if (saved) {
      this.state = { type: "RECONNECTING", roomCode: saved.roomCode };
      this.root.textContent = "Reconnecting…";
      try {
        return this.enter(
          await this.connection.reconnect(saved.token),
          saved.displayName,
        );
      } catch {
        this.reconnect.clear();
      }
    }
    this.showLobby();
  }

  private showLobby(message?: string) {
    this.lobby?.dispose();
    this.session?.dispose();
    this.workshop?.dispose();
    this.staging?.dispose();
    this.session = undefined;
    this.workshop = undefined;
    this.staging = undefined;
    this.lobby = undefined;
    this.root.replaceChildren();
    this.root.className = "app-shell";
    this.state = { type: "LOBBY" };
    const query = new URLSearchParams(location.search).get("room") ?? "";
    const code = validateRoomCode(query);
    this.lobby = new LobbyView(
      code.ok ? code.value : "",
      this.profile.displayName,
      (name, settings) =>
        this.showCustomization({ action: "CREATE", name, settings }),
      (name, room) =>
        this.showCustomization({ action: "JOIN", name, code: room }),
      this.publicConfig,
      this.profile,
      () => savePlayerProfile(this.profile),
    );
    this.root.append(this.lobby.element);
    if (message) this.lobby.showError(message);
  }

  private showCustomization(request: RoomRequest) {
    this.lobby?.dispose();
    this.lobby = undefined;
    this.root.replaceChildren();
    this.state = { type: "CUSTOMIZATION" };
    this.profile.displayName = request.name;
    this.workshop = new CustomizationView(
      this.profile,
      (loadout) => {
        this.profile.loadout = loadout;
        this.profile.displayName = request.name;
        savePlayerProfile(this.profile);
        void this.connect(request, loadout);
      },
      () => this.showLobby(),
      this.publicConfig,
    );
    this.root.append(this.workshop.element);
  }

  private async connect(request: RoomRequest, loadout: PlayerLoadoutSelection) {
    if (this.busy) return;
    this.busy = true;
    this.state = { type: "CONNECTING", action: request.action };
    try {
      const room =
        request.action === "CREATE"
          ? await this.connection.create(
              request.name,
              request.settings,
              loadout,
            )
          : await this.connection.join(request.code!, request.name, loadout);
      await this.showStaging(room, request.name, loadout);
    } catch (error) {
      if (import.meta.env.DEV) console.error(error);
      this.showLobby(
        friendly(
          error instanceof Error
            ? error.message
            : "Could not connect to the game server.",
        ),
      );
    } finally {
      this.busy = false;
    }
  }

  private async showStaging(
    room: Room<WorldState>,
    name: string,
    loadout: PlayerLoadoutSelection,
  ) {
    if (!room.state?.islands)
      await new Promise<void>((resolve) =>
        room.onStateChange.once(() => resolve()),
      );
    this.workshop?.dispose();
    this.root.replaceChildren();
    this.state = { type: "ROOM_STAGING", roomCode: room.roomId };
    this.staging = new RoomStagingView(
      room,
      name,
      loadout,
      () => void this.enter(room, name),
      () => void this.leave(room),
    );
    this.root.append(this.staging.element);
    history.replaceState(null, "", `?room=${room.roomId}`);
  }

  private async enter(room: Room<WorldState>, name: string) {
    if (!room.state?.islands)
      await new Promise<void>((resolve) =>
        room.onStateChange.once(() => resolve()),
      );
    this.staging?.dispose();
    this.root.replaceChildren();
    this.state = { type: "IN_ROOM", roomCode: room.roomId };
    this.reconnect.save({
      token: room.reconnectionToken,
      roomCode: room.roomId,
      displayName: name,
    });
    this.session = new GameSession(
      room,
      name,
      this.root,
      () => void this.leave(room),
      this.publicConfig,
      this.profile,
      () => savePlayerProfile(this.profile),
    );
    history.replaceState(null, "", `?room=${room.roomId}`);
    room.onReconnect(() =>
      this.reconnect.save({
        token: room.reconnectionToken,
        roomCode: room.roomId,
        displayName: name,
      }),
    );
    room.onError((code, message) => {
      if (import.meta.env.DEV) console.warn("Room error", code, message);
    });
    room.onLeave((code, reason) => {
      if (import.meta.env.DEV) console.warn("Room left", code, reason);
      if (this.state.type === "IN_ROOM" || this.state.type === "ROOM_STAGING") {
        this.reconnect.clear();
        this.showLobby("Connection closed.");
      }
    });
  }

  private async leave(room?: Room<WorldState>) {
    this.state = { type: "LOBBY" };
    this.reconnect.clear();
    try {
      await room?.leave(true);
    } finally {
      history.replaceState(null, "", location.pathname);
      this.showLobby();
    }
  }
}

function friendly(message: string) {
  const lower = message.toLowerCase();
  if (lower.includes("not found"))
    return "Room not found. Check the six-character code.";
  if (lower.includes("full")) return "That room is full.";
  if (lower.includes("failed to fetch") || lower.includes("network"))
    return "The game server is unavailable. Try again shortly.";
  return message || "Could not connect. Please try again.";
}
