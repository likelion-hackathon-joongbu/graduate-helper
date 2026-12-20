import { evaluateGraduation } from "./graduation/evaluate.ts";
import { demoGraduationCriteria } from "../data/graduation-criteria.ts";
import { createGraduationExample } from "../data/graduation-example.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { changeRecord, summarize, searchActivities, activityDashboard } from "./activities.ts";
import { offers, initialRecords } from "./activities.fixture.ts";

test("demo separates recognized and pending", () => {
  assert.deepEqual(summarize(initialRecords), { recognizedPoints: 22, pendingPoints: 8, plannedPoints: 0, review: false });
});
test("saving an offer with points awards nothing", () => {
  assert.deepEqual(activityDashboard(offers, [], [offers[0].id], "").hexa, { recognizedPoints: 0, pendingPoints: 0 });
});
test("planned points are separate", () => {
  const totals = summarize(changeRecord([], offers[0], "planned", 5));
  assert.equal(totals.plannedPoints, 5);
  assert.equal(totals.recognizedPoints, 0);
  assert.equal(totals.pendingPoints, 0);
});
test("actual award replaces pending estimate under same id", () => {
  const updated = changeRecord(initialRecords, offers[5], "recognized", 6);
  assert.equal(updated.length, 2);
  assert.equal(updated[1].id, "hexa-2");
  assert.equal("expectedPoints" in updated[1], false);
  assert.equal(summarize(updated).recognizedPoints, 28);
  assert.equal(summarize(updated).pendingPoints, 0);
});
test("duplicate activity is held for review", () => {
  const totals = summarize([...initialRecords, { ...initialRecords[0], id: "copy" }]);
  assert.equal(totals.review, true);
  assert.equal(totals.recognizedPoints, 0);
});
test("removal and invalid inputs", () => {
  assert.equal(changeRecord(initialRecords, offers[4], "none", 0).length, 1);
  for (const n of [-1, Infinity, NaN]) assert.throws(() => changeRecord([], offers[0], "recognized", n));
});
test("search intersects keyword and category", () => {
  assert.deepEqual(searchActivities(offers, " 보안 ", "진로"), [offers[0]]);
});
test("recommendations prioritize interests and omit saved and recorded offers", () => {
  const { recommendations } = activityDashboard(offers, initialRecords, [offers[0].id], "봉사");
  assert.deepEqual(recommendations.map(r => r.id), ["volunteer", "portfolio", "study"]);
});

test("activity totals match graduation for changes, duplicates and invalid points", () => {
  for (const hexa of [
    initialRecords,
    changeRecord(initialRecords, offers[0], "planned", 5),
    changeRecord(initialRecords, offers[5], "recognized", 6),
    [initialRecords[0], { ...initialRecords[1], id: initialRecords[0].id }],
    [{ ...initialRecords[0], recognizedPoints: -1 }],
  ]) {
    const student = { ...createGraduationExample(), hexa };
    const result = evaluateGraduation(demoGraduationCriteria, student, "confirmed");
    const totals = summarize(hexa);
    assert.deepEqual(result.hexa, {
      recognized: totals.recognizedPoints, pending: totals.pendingPoints, planned: totals.plannedPoints,
    });
  }
});
