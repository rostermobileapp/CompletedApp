import { createHash } from "node:crypto";
import { generateSchoolInviteCode } from "./highSchoolInvitationCode";
import type { ParentSql } from "./highSchoolParentSecurity";

const digest = (code: string) => createHash("sha256").update(code).digest("hex");

export async function hasTeamInviteCodeColumn(db: Pick<ParentSql, "query">) {
  const { rows } = await db.query(
    `SELECT 1 FROM information_schema.columns
      WHERE table_schema='hs_onboarding' AND table_name='teams' AND column_name='invite_code'
      LIMIT 1`,
  );
  return rows.length > 0;
}

/**
 * Generate a short code unique across reusable team codes and short-lived
 * staff invitations. The transaction lock prevents concurrent generators from
 * choosing the same six-character code.
 */
export async function createSchoolTeamInviteCode(db: Pick<ParentSql, "query">) {
  await db.query("SELECT pg_advisory_xact_lock(hashtext('hs_onboarding_short_invite_codes'))");
  for (let attempt = 0; attempt < 100; attempt++) {
    const code = generateSchoolInviteCode();
    const codeDigest = digest(code);
    const collision = await db.query(`SELECT 1 FROM hs_onboarding.teams WHERE code_digest=$1
      UNION ALL SELECT 1 FROM hs_onboarding.invitations WHERE token_digest=$1 LIMIT 1`, [codeDigest]);
    if (!collision.rows.length) return { code, digest: codeDigest };
  }
  throw new Error("INVITE_CODE_GENERATION_FAILED");
}
