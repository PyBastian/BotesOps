import type { Room } from "@colyseus/sdk";
import type { PublicGameConfig } from "@game/config/public";
import type {
  NavalRoomSettings,
  PlayerLoadoutSelection,
  WorldState,
} from "@game/protocol";
import { validateRoomCode } from "@game/protocol";
import type { LobbyView } from "../ui/LobbyView";
import type { RoomStagingView } from "../ui/RoomStagingView";
import { NetworkClient } from "../network/NetworkClient";
import { RoomConnection } from "../network/RoomConnection";
import { ReconnectionManager } from "../network/ReconnectionManager";
import type { GameSession } from "../game/GameSession";
import { waitForGameplayReadiness } from "../game/GameplayReadiness";
import { GameErrorView } from "../ui/GameErrorView";
import {
  loadPlayerProfile,
  savePlayerProfile,
  type LocalPlayerProfile,
} from "../profile/PlayerProfile";
import type { AppState } from "./AppState";
import { loadPublicConfig } from "./publicConfig";
import { MobileExperienceController } from "../platform/MobileExperienceController";
import { t } from "../i18n";

type RoomRequest = {
  action: "CREATE" | "JOIN";
  name: string;
  code?: string;
  settings?: NavalRoomSettings;
  quick?: boolean;
};

export class App {
  private state: AppState = { type: "LOBBY" };
  private network = new NetworkClient();
  private connection = new RoomConnection(this.network);
  private reconnect = new ReconnectionManager();
  private lobby?: LobbyView;
  private staging?: RoomStagingView;
  private session?: GameSession;
  private busy = false;
  private profile: LocalPlayerProfile = loadPlayerProfile();
  private publicConfig?: PublicGameConfig;
  private readonly mobile: MobileExperienceController;
  private readonly roomLifecycle = new WeakSet<Room<WorldState>>();

  constructor(private root: HTMLElement) {
    this.mobile = new MobileExperienceController(root);
  }

  async start() {
    try {
      this.publicConfig = (await loadPublicConfig()).config;
    } catch (error) {
      if (import.meta.env.DEV)
        console.warn(
          "[BoatOps:Bootstrap] Using client fallback configuration",
          error,
        );
    }
    const saved = this.reconnect.load();
    if (saved) {
      this.state = { type: "RECONNECTING", roomCode: saved.roomCode };
      this.root.textContent = t("Reconnecting…");
      try {
        return this.enter(
          await this.connection.reconnect(saved.token),
          saved.displayName,
        );
      } catch {
        this.reconnect.clear();
      }
    }
    await this.showLobby();
  }

  private async showLobby(message?: string) {
    const { LobbyView } = await import("../ui/LobbyView");
    this.lobby?.dispose();
    this.session?.dispose();
    this.staging?.dispose();
    this.session = undefined;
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
      (name) =>
        this.launchSavedLoadout({ action: "CREATE", name, quick: true }),
      (name, settings) =>
        this.launchSavedLoadout({ action: "CREATE", name, settings }),
      (name, room) =>
        this.launchSavedLoadout({ action: "JOIN", name, code: room }),
      this.publicConfig,
      this.profile,
      () => savePlayerProfile(this.profile),
      this.mobile.mobile,
    );
    this.root.append(this.lobby.element);
    if (message) this.lobby.showError(message);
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
      if (request.quick) await this.enter(room, request.name);
      else await this.showStaging(room, request.name, loadout);
    } catch (error) {
      if (import.meta.env.DEV)
        console.error("[BoatOps:Network] Arena connection failed", error);
      await this.showLobby(
        friendly(
          error instanceof Error
            ? error.message
            : t("Could not connect to the game server."),
        ),
      );
    } finally {
      this.busy = false;
    }
  }

  private launchSavedLoadout(request: RoomRequest) {
    this.profile.displayName = request.name;
    savePlayerProfile(this.profile);
    void this.connect(request, structuredClone(this.profile.loadout));
  }

  private async showStaging(
    room: Room<WorldState>,
    name: string,
    loadout: PlayerLoadoutSelection,
  ) {
    const { RoomStagingView } = await import("../ui/RoomStagingView");
    if (!room.state?.islands)
      await new Promise<void>((resolve) =>
        room.onStateChange.once(() => resolve()),
      );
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
    let session: GameSession | undefined;
    try {
      if (this.mobile.mobile && this.profile.mobileControls.autoFullscreen)
        this.mobile.requestImmersive();
      await waitForGameplayReadiness(room);
      this.staging?.dispose();
      this.root.replaceChildren();
      this.state = { type: "IN_ROOM", roomCode: room.roomId };
      this.reconnect.save({
        token: room.reconnectionToken,
        roomCode: room.roomId,
        displayName: name,
      });
      this.attachRoomLifecycle(room, name);
      const { GameSession } = await import("../game/GameSession");
      session = new GameSession({
        room,
        name,
        container: this.root,
        leave: () => void this.leave(room),
        publicConfig: this.publicConfig,
        profile: this.profile,
        mobileExperience: this.mobile,
        saveProfile: () => savePlayerProfile(this.profile),
        onError: (error) => this.showGameError(room, name, error),
      });
      await session.initialize();
      await session.start();
      this.session = session;
      history.replaceState(null, "", `?room=${room.roomId}`);
    } catch (error) {
      session?.dispose();
      this.showGameError(room, name, error);
    }
  }

  private attachRoomLifecycle(room: Room<WorldState>, name: string) {
    if (this.roomLifecycle.has(room)) return;
    this.roomLifecycle.add(room);
    room.onReconnect(() =>
      this.reconnect.save({
        token: room.reconnectionToken,
        roomCode: room.roomId,
        displayName: name,
      }),
    );
    room.onError((code, message) => {
      if (import.meta.env.DEV)
        console.warn("[BoatOps:Network] Room error", code, message);
    });
    room.onLeave((code, reason) => {
      if (import.meta.env.DEV)
        console.warn("[BoatOps:Network] Room left", code, reason);
      if (
        this.state.type === "IN_ROOM" ||
        this.state.type === "ROOM_STAGING" ||
        this.state.type === "ERROR"
      ) {
        this.reconnect.clear();
        void this.showLobby(t("Connection closed."));
      }
    });
  }

  private showGameError(room: Room<WorldState>, name: string, error: unknown) {
    const details =
      error instanceof Error ? (error.stack ?? error.message) : String(error);
    console.error("[BoatOps:Scene] Gameplay startup failed", error);
    this.session?.dispose();
    this.session = undefined;
    this.staging?.dispose();
    this.staging = undefined;
    this.root.replaceChildren();
    this.root.className = "app-shell";
    this.state = { type: "ERROR", message: t("Gameplay renderer failed") };
    const view = new GameErrorView(
      t("The ship is ready, but the gameplay scene could not start."),
      details,
      () => void this.enter(room, name),
      () => void this.leave(room),
    );
    this.root.append(view.element);
  }

  private async leave(room?: Room<WorldState>) {
    this.state = { type: "LOBBY" };
    this.reconnect.clear();
    try {
      await room?.leave(true);
    } finally {
      history.replaceState(null, "", location.pathname);
      await this.showLobby();
    }
  }
}

function friendly(message: string) {
  const lower = message.toLowerCase();
  if (lower.includes("not found"))
    return t("Room not found. Check the six-character code.");
  if (lower.includes("full")) return t("That room is full.");
  if (lower.includes("failed to fetch") || lower.includes("network"))
    return t("The game server is unavailable. Try again shortly.");
  return message ? t(message) : t("Could not connect. Please try again.");
}
