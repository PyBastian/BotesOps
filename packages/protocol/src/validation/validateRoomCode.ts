import { ROOM_CODE_ALPHABET } from "../constants.js";
import type { ValidationResult } from "./validateDisplayName.js";
export function normalizeRoomCode(value: string): string {
  return value.replace(/\s/g, "").toUpperCase().slice(0, 6);
}
export function validateRoomCode(value: unknown): ValidationResult<string> {
  if (typeof value !== "string")
    return { ok: false, error: "Enter a room code." };
  const code = normalizeRoomCode(value);
  return code.length === 6 &&
    [...code].every((c) => ROOM_CODE_ALPHABET.includes(c))
    ? { ok: true, value: code }
    : { ok: false, error: "Room code must be six valid characters." };
}
