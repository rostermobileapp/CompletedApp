import assert from "node:assert/strict";
import test from "node:test";
import {
  isSchoolInviteCode,
  normalizeSchoolInvitationToken,
  normalizeSchoolInviteCode,
  SCHOOL_INVITE_CODE_ALPHABET,
} from "../shared/highSchoolInvitationCode";
import { generateSchoolInviteCode } from "./highSchoolInvitationCode";
import { lookupSchoolTeamByInviteCode } from "./schoolTeamInviteCode";
import { createHash } from "node:crypto";

test("generates six uppercase alphanumeric characters from the readable alphabet", () => {
  const code = generateSchoolInviteCode(Uint8Array.from([0, 1, 9, 10, 30, 31]));
  assert.equal(code.length, 6);
  assert.equal(code, Array.from([0, 1, 9, 10, 30, 31], n => SCHOOL_INVITE_CODE_ALPHABET[n]).join(""));
  assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/);
  assert.equal(generateSchoolInviteCode(Uint8Array.from([0, 0, 0, 0, 0, 0])), "AAAAAA");
  assert.equal(generateSchoolInviteCode(Uint8Array.from([31, 31, 31, 31, 31, 31])), "999999");
});

test("accepts short codes without case sensitivity and keeps legacy links usable", () => {
  assert.equal(isSchoolInviteCode("a2b3c4"), true);
  assert.equal(normalizeSchoolInviteCode(" a2b3c4 "), "A2B3C4");
  assert.equal(normalizeSchoolInviteCode("ASM6XZ"), "ASM6XZ");
  assert.equal(normalizeSchoolInviteCode("a1b2c3d4e5f60718"), "A1B2C3D4E5F60718");
  assert.equal(normalizeSchoolInvitationToken("a1b2c3d4e5f60718"), "A1B2C3D4E5F60718");
  assert.equal(normalizeSchoolInvitationToken("a2b3c4"), "A2B3C4");
  assert.equal(normalizeSchoolInvitationToken("O2B3C4"), null);
  assert.equal(normalizeSchoolInvitationToken("T12345"), null);
  assert.equal(normalizeSchoolInvitationToken("hgWJxMYNLvRxQzWWDBZN..."), null);
  assert.equal(normalizeSchoolInvitationToken("hgWJxMYNLvRxQzWWDBZNPoLMx4940VFczIho47-7Q"), "hgWJxMYNLvRxQzWWDBZNPoLMx4940VFczIho47-7Q");
});

test("lookupSchoolTeamByInviteCode resolves active team codes by SHA-256 digest and ignores invalid codes", async () => {
  const expectedDigest = createHash("sha256").update("8EVYYC").digest("hex");
  const mockRow = {
    teamId: "8c51d860-c5f8-4a10-8ee6-157dbee6a1a4",
    teamName: "Varsity",
    programName: "Boy's Hockey",
    schoolName: "Mentor High School",
    leagueName: "Greater Cleveland High School Hockey League",
    leagueType: "high_school" as const,
  };
  let queryCount = 0;
  const db = {
    query: async (sql: string, params?: unknown[]) => {
      queryCount++;
      if (sql.includes("WHERE t.code_digest = $1") && params?.[0] === expectedDigest) {
        return { rows: [mockRow] };
      }
      return { rows: [] };
    },
  };

  assert.equal(await lookupSchoolTeamByInviteCode(db, "not-a-code"), null);
  assert.equal(queryCount, 0);

  const match = await lookupSchoolTeamByInviteCode(db, " 8evyyc ");
  assert.deepEqual(match, { ...mockRow, code: "8EVYYC" });

  assert.equal(await lookupSchoolTeamByInviteCode(db, "ZZZZZZ"), null);
});
