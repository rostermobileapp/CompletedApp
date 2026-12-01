import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assertTriviaNovelty, buildTriviaNoveltyPrompt, findQuestionRepeatReason,
  TriviaRepeatError, type TriviaFact, type NoveltyVerdict,
} from "./triviaUniqueness";

const originalSix: TriviaFact = {
  question: "Which nickname describes the NHL's six teams from 1942 to 1967?",
  choices: ["Founders Six", "Original Six", "Classic Six", "Heritage Six"],
  correct_index: 1,
  explanation: "The six NHL clubs in the 1942–1967 era are known as the Original Six.",
};
const novel: NoveltyVerdict = {
  repeats_fact: false, confidence: "high", matching_history_index: null, notes: "Independent fact.",
};

test("exact repeats are blocked anywhere in history without spending an API call", async () => {
  let calls = 0;
  const history = [originalSix, ...Array.from({ length: 120 }, (_, i) => ({
    ...originalSix, question: `Independent fixture ${i}`,
  }))];
  await assert.rejects(assertTriviaNovelty(originalSix, history, async () => {
    calls++; return novel;
  }), TriviaRepeatError);
  assert.equal(calls, 0);
});

test("normalizes typography, punctuation, capitalization, and Original 6 spelling", () => {
  assert.match(findQuestionRepeatReason("WHICH CLUB belongs to the Original 6?",
    [{ question: "Which club belongs to the Original Six!" }])!, /exact duplicate/);
});

test("semantic review rejects a differently worded question about the same fact", async () => {
  const candidate = { ...originalSix, question: "Which group included Montreal, Toronto, Boston, Detroit, Chicago and New York before expansion?" };
  assert.equal(findQuestionRepeatReason(candidate.question, [originalSix]), null);
  await assert.rejects(assertTriviaNovelty(candidate, [originalSix], async (entry, batch) => {
    assert.equal(entry, candidate);
    assert.equal(batch[0], originalSix);
    return { repeats_fact: true, confidence: "high", matching_history_index: 0, notes: "Same Original Six membership fact." };
  }), /Repeated trivia fact/);
});

test("reviews every history batch, including old entries and future scheduled questions", async () => {
  const history = Array.from({ length: 121 }, (_, i) => ({ ...originalSix, question: `Historical fixture ${i}` }));
  const sizes: number[] = [];
  await assert.rejects(assertTriviaNovelty(originalSix, history, async (_candidate, batch) => {
    sizes.push(batch.length);
    return sizes.length === 4
      ? { repeats_fact: true, confidence: "high", matching_history_index: 0, notes: "Old fact reworded." }
      : novel;
  }), TriviaRepeatError);
  assert.deepEqual(sizes, [40, 40, 40, 1]);
});

test("uncertainty and reviewer failures cannot approve publication", async () => {
  for (const confidence of ["low", "medium"] as const) {
    await assert.rejects(assertTriviaNovelty(originalSix, [{ ...originalSix, question: "Distinct fixture" }],
      async () => ({ ...novel, confidence })), /could not be confirmed/);
  }
  await assert.rejects(assertTriviaNovelty(originalSix, [{ ...originalSix, question: "Distinct fixture" }],
    async () => { throw new Error("API unavailable"); }), /API unavailable/);
});

test("invalid or contradictory semantic evidence fails closed", async () => {
  for (const verdict of [
    { ...novel, repeats_fact: true, matching_history_index: null },
    { ...novel, repeats_fact: true, matching_history_index: 1 },
    { ...novel, matching_history_index: 0 },
  ]) {
    await assert.rejects(assertTriviaNovelty(originalSix, [{ ...originalSix, question: "Distinct fixture" }],
      async () => verdict), /invalid history reference|inconsistent evidence/);
  }
});

test("independent facts may share a team and all-empty-history is novel", async () => {
  const candidate = { ...originalSix, question: "What arena is home to the Boston Bruins?" };
  await assertTriviaNovelty(candidate, [originalSix], async () => novel);
  await assertTriviaNovelty(candidate, [], async () => { throw new Error("Must not call for empty history"); });
});

test("semantic prompt includes answers, explanations, inversion and variation rules", () => {
  const prompt = buildTriviaNoveltyPrompt(originalSix, [originalSix]);
  assert.match(prompt, /"correct_index":1/);
  assert.match(prompt, /"explanation":/);
  assert.match(prompt, /reversed question\/answer/);
  assert.match(prompt, /variations of the same question/);
  assert.match(prompt, /Sharing a player, team, year/);
});
