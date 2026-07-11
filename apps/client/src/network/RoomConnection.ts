import type { Room } from "@colyseus/sdk";
import {
  NAVAL_SERVER_MESSAGE,
  PROTOCOL_VERSION,
  type NavalRoomSettings,
  type PlayerLoadoutSelection,
  type WorldState,
} from "@game/protocol";
import type { NetworkClient } from "./NetworkClient";
export class RoomConnection {
  constructor(private readonly network: NetworkClient) {}
  create(
    displayName: string,
    settings?: NavalRoomSettings,
    loadout?: PlayerLoadoutSelection,
  ): Promise<Room<WorldState>> {
    return this.network.client
      .create<WorldState>("world", {
        displayName,
        protocolVersion: PROTOCOL_VERSION,
        settings,
        loadout,
      })
      .then((room) => this.registerServerMessages(room));
  }
  join(
    roomCode: string,
    displayName: string,
    loadout?: PlayerLoadoutSelection,
  ): Promise<Room<WorldState>> {
    return this.network.client
      .joinById<WorldState>(roomCode, {
        displayName,
        protocolVersion: PROTOCOL_VERSION,
        loadout,
      })
      .then((room) => this.registerServerMessages(room));
  }
  reconnect(token: string): Promise<Room<WorldState>> {
    return this.network.client.reconnect<WorldState>(token);
  }

  private registerServerMessages(room: Room<WorldState>) {
    // Register before App builds the staging screen. The server emits this
    // during onJoin, so an early handler also avoids an SDK "unregistered
    // message" warning when the loadout is normalized.
    room.onMessage(NAVAL_SERVER_MESSAGE.LOADOUT_SANITIZED, () => {});
    return room;
  }
}
