import assert from "node:assert/strict";
import test from "node:test";
import {
  isSchoolInviteCode,
  normalizeSchoolInvitationToken,
  normalizeSchoolInviteCode,
  SCHOOL_INVITE_CODE_ALPHABET,
} from "../shared/highSchoolInvitationCode";
import { generateSchoolInviteCode } from "./highSchoolInvitationCode";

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
