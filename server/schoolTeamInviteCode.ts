import { createHash } from "node:crypto";
import { generateSchoolInviteCode } from "./highSchoolInvitationCode";
import { normalizeSchoolInviteCode } from "../shared/highSchoolInvitationCode";
import type { ParentSql } from "./highSchoolParentSecurity";

const digest = (code: string) => createHash("sha256").update(code).digest("hex");

export interface SchoolTeamInviteLookupResult {
  teamId: string;
  teamName: string;
  programName: string;
  schoolName: string | null;
  leagueName: string | null;
  leagueType: "high_school" | "youth";
  code: string;
}

export async function lookupSchoolTeamByInviteCode(
  db: Pick<ParentSql, "query">,
  rawCode: string,
): Promise<SchoolTeamInviteLookupResult | null> {
  const code = normalizeSchoolInviteCode(rawCode);
  if (!code) return null;
  const codeDigest = digest(code);

  const direct = await db.query(
    `SELECT t.id AS "teamId",
            t.name AS "teamName",
            p.name AS "programName",
            s.name AS "schoolName",
            l.name AS "leagueName",
            CASE WHEN l.league_type = 'youth' THEN 'youth' ELSE 'high_school' END AS "leagueType"
       FROM hs_onboarding.teams t
       JOIN hs_onboarding.programs p ON p.id = t.program_id
       JOIN public.teams canonical ON canonical.id = t.id::text
        AND canonical.program_id = p.id
        AND canonical.program_type IN ('high_school', 'youth')
       LEFT JOIN hs_onboarding.schools s ON s.id = p.school_id AND s.deleted_at IS NULL
       LEFT JOIN public.leagues l ON l.id = p.league_id::text
      WHERE t.code_digest = $1
        AND t.deleted_at IS NULL
        AND p.deleted_at IS NULL
        AND p.status = 'approved'
      LIMIT 1`,
    [codeDigest],
  );
  if (direct.rows[0]) {
    return { ...(direct.rows[0] as Omit<SchoolTeamInviteLookupResult, "code">), code };
  }

  const legacy = await db.query(
    `SELECT t.id AS "teamId",
            t.name AS "teamName",
            p.name AS "programName",
            s.name AS "schoolName",
            l.name AS "leagueName",
            CASE WHEN l.league_type = 'youth' THEN 'youth' ELSE 'high_school' END AS "leagueType"
       FROM hs_onboarding.invitations i
       JOIN hs_onboarding.teams t ON t.id = i.team_id
       JOIN hs_onboarding.programs p ON p.id = t.program_id
       JOIN public.teams canonical ON canonical.id = t.id::text
        AND canonical.program_id = p.id
        AND canonical.program_type IN ('high_school', 'youth')
       LEFT JOIN hs_onboarding.schools s ON s.id = p.school_id AND s.deleted_at IS NULL
       LEFT JOIN public.leagues l ON l.id = p.league_id::text
      WHERE i.token_digest = $1
        AND i.kind = 'staff'
        AND t.deleted_at IS NULL
        AND p.deleted_at IS NULL
        AND p.status = 'approved'
      LIMIT 1`,
    [codeDigest],
  );
  if (legacy.rows[0]) {
    return { ...(legacy.rows[0] as Omit<SchoolTeamInviteLookupResult, "code">), code };
  }

  return null;
}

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
