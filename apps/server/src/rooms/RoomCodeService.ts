import { randomInt } from "node:crypto";
import type { Presence } from "colyseus";
import { ROOM_CODE_ALPHABET } from "@game/protocol";
const key = (code: string) => `room-code:${code}`;
export class RoomCodeService {
  constructor(private readonly presence: Presence) {}
  async reserve(): Promise<string> {
    for (let attempt = 0; attempt < 100; attempt++) {
      const code = Array.from(
        { length: 6 },
        () => ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)],
      ).join("");
      if (!(await this.presence.exists(key(code)))) {
        await this.presence.set(key(code), "reserved");
        return code;
      }
    }
    throw new Error("Unable to allocate a room code. Please try again.");
  }
  async release(code: string): Promise<void> {
    await this.presence.del(key(code));
  }
}
