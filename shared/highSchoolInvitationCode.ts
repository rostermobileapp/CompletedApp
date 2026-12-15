export const SCHOOL_INVITE_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const shortCodePattern = /^[A-HJ-NP-Z2-9]{6}$/i;
const legacyTeamCodePattern = /^[0-9A-F]{16}$/i;
const legacyTokenPattern = /^[A-Za-z0-9_-]{32,128}$/;

export function isSchoolInviteCode(value: string): boolean {
  const trimmed = value.trim();
  return shortCodePattern.test(trimmed) || legacyTeamCodePattern.test(trimmed);
}

export function normalizeSchoolInviteCode(value: string): string | null {
  const trimmed = value.trim();
  return isSchoolInviteCode(trimmed) ? trimmed.toUpperCase() : null;
}

export function normalizeSchoolInvitationToken(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return normalizeSchoolInviteCode(value) ?? (legacyTokenPattern.test(value) ? value : null);
}
