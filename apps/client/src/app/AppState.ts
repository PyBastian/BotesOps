export type AppState =
  | { type: "LOBBY" }
  | { type: "CUSTOMIZATION" }
  | { type: "CONNECTING"; action: "CREATE" | "JOIN" }
  | { type: "IN_ROOM"; roomCode: string }
  | { type: "ROOM_STAGING"; roomCode: string }
  | { type: "RECONNECTING"; roomCode: string }
  | { type: "CONNECTION_LOST"; roomCode: string }
  | { type: "ERROR"; message: string };
