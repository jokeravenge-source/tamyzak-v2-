export function parseProfileUsername(value: string): string | null {
  const username = value.trim().replace(/^@/, "");
  return /^[A-Za-z0-9_]{3,24}$/.test(username) ? username.toLowerCase() : null;
}
