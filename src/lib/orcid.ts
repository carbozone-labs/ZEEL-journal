export function normalizeOrcidId(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\/orcid\.org\//i, "")
    .toUpperCase();
}

/**
 * Validates an ORCID iD against the 16-character hyphenated format
 * and ISO 7064 Mod 11-2 checksum digit.
 */
export function isValidOrcidId(raw: string): boolean {
  const normalized = normalizeOrcidId(raw);
  if (!/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(normalized)) {
    return false;
  }

  const digits = normalized.replace(/-/g, "");
  let total = 0;
  for (let i = 0; i < 15; i++) {
    const digit = Number(digits[i]);
    total = (total + digit) * 2;
  }
  const remainder = total % 11;
  const result = (12 - remainder) % 11;
  const expectedCheck = result === 10 ? "X" : String(result);
  return digits[15] === expectedCheck;
}

export function isOrcidOAuthConfigured(): boolean {
  return Boolean(
    process.env.ORCID_CLIENT_ID?.trim() && process.env.ORCID_CLIENT_SECRET?.trim()
  );
}
