import type { PublicConfigResponse } from "@game/config/public";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function loadPublicConfig(): Promise<PublicConfigResponse> {
  const response = await fetch("/api/config/public", {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok)
    throw new Error(`Public configuration request failed: ${response.status}`);
  const value: unknown = await response.json();
  if (
    !isRecord(value) ||
    typeof value.checksum !== "string" ||
    !isRecord(value.config)
  )
    throw new Error("Public configuration response is invalid");
  return value as unknown as PublicConfigResponse;
}
