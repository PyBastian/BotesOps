import { Client } from "@colyseus/sdk";
export class NetworkClient {
  readonly client = new Client(
    import.meta.env.VITE_GAME_SERVER_URL ||
      (import.meta.env.DEV
        ? `${location.protocol}//${location.hostname}:2567`
        : location.origin),
  );
}
