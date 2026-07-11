export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };
export function validateDisplayName(value: unknown): ValidationResult<string> {
  if (typeof value !== "string")
    return { ok: false, error: "Enter a display name." };
  const name = value.trim();
  if (name.length < 2)
    return { ok: false, error: "Display name must be at least 2 characters." };
  if (name.length > 20)
    return { ok: false, error: "Display name must be 20 characters or fewer." };
  if (/\p{Cc}/u.test(name))
    return {
      ok: false,
      error: "Display name cannot contain control characters.",
    };
  return { ok: true, value: name };
}
