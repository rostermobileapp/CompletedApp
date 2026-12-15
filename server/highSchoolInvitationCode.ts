import { randomBytes } from "node:crypto";
import { SCHOOL_INVITE_CODE_ALPHABET } from "../shared/highSchoolInvitationCode";

/** Six uniformly selected characters from a 32-symbol, easy-to-read alphabet. */
export function generateSchoolInviteCode(bytes: Uint8Array = randomBytes(6)): string {
  if (bytes.length !== 6) throw new Error("INVITE_CODE_RANDOM_SOURCE_MUST_BE_SIX_BYTES");
  return Array.from(bytes, byte => SCHOOL_INVITE_CODE_ALPHABET[byte & 31]).join("");
}
