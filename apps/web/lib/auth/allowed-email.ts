export function isAllowedAuthEmail(email?: string | null): boolean {
  const allowlist = process.env.DUB_AUTH_ALLOWED_EMAILS;
  if (allowlist === undefined) {
    return true;
  }

  const normalizedEmail = email?.trim().toLowerCase();
  return Boolean(
    normalizedEmail &&
      allowlist
        .split(",")
        .some((entry) => entry.trim().toLowerCase() === normalizedEmail),
  );
}
