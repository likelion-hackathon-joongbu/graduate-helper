import type { SchoolEvaluation, SchoolItem, SchoolSnapshot, SchoolTableDraft } from "../../types/graduation-table";
import { completeSchoolItems, reconcileTopicItems, schoolItemState } from "./table-parser";
import { certificationOptions, officialGraduationCriteria } from "../../data/graduation-criteria";

/** Fill missing targets for the supported 2026 freshman profile. The school observation stays intact. */
function withOfficialTarget(item: SchoolItem) {
  if (item.required !== null || item.issue === "conflict" || item.issue === "unsupported") return item;
  const ruleId = item.id === "major-b" ? "major-required" : item.id;
  const rule = officialGraduationCriteria.rules.find(rule => rule.id === ruleId && rule.source.verified && rule.target !== undefined);
  if (!rule) return item;
  return {
    ...item, required: rule.target!, requiredSource: rule.source, requirementDescription: rule.description,
    issue: item.issue === "missing" && item.acquired !== null ? null : item.issue,
  };
}

export function normalizeSchoolSnapshot(value: unknown): SchoolSnapshot {
  if (!value || typeof value !== "object") throw new Error("저장할 현황을 확인해주세요.");
  const data = value as Record<string, unknown>;
  if (data.version !== 1 || typeof data.observedOn !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(data.observedOn) ||
    Number.isNaN(Date.parse(data.observedOn)) || new Date(data.observedOn).toISOString().slice(0, 10) !== data.observedOn) throw new Error("학교 현황 조회일을 입력해주세요.");
  if (!["html", "markdown", "tsv", "unsupported"].includes(String(data.format)) || !["none", "applied", "unknown"].includes(String(data.multiMajor)) || !Array.isArray(data.items) || data.items.length > 500 || !data.items.length) throw new Error("현황 형식이 올바르지 않습니다.");
  const ids = new Set<string>();
  const items: SchoolItem[] = data.items.map(value => {
    if (!value || typeof value !== "object") throw new Error("항목을 확인해주세요.");
    const row = value as Record<string, unknown>;
    if (typeof row.id !== "string" || row.id.length > 200 || !row.id || ids.has(row.id) || typeof row.label !== "string" || !row.label || row.label.length > 120 ||
      /성명|이름|학번|학적번호|전화번호|이메일/.test(row.label) || !["major", "general", "basic", "core", "topics", "hexa", "multi", "unknown"].includes(String(row.section)) ||
      !["credits", "course", "topic", "topic_count", "hexa", "check"].includes(String(row.kind)) || !["학점", "점", "과목", "주제군", "건"].includes(String(row.unit)) ||
      !["met", "short", "unknown"].includes(String(row.state)) || !["confirmed", "planned", "pending"].includes(String(row.basis)) || !(row.issue === null || ["missing", "conflict", "unsupported"].includes(String(row.issue)))) throw new Error("중복 항목 또는 잘못된 분류를 확인해주세요.");
    for (const field of ["acquired", "required"]) {
      const number = row[field];
      if (number !== null && (typeof number !== "number" || !Number.isFinite(number) || number < 0 || number > 10000)) throw new Error("학점과 점수는 0~10000 사이의 숫자로 입력해주세요.");
    }
    ids.add(row.id);
    return { id: row.id, section: row.section as SchoolItem["section"], kind: row.kind as SchoolItem["kind"], label: row.label,
      acquired: row.acquired as number | null, required: row.required as number | null, unit: row.unit as SchoolItem["unit"],
      state: row.state as SchoolItem["state"], basis: row.basis as SchoolItem["basis"], issue: row.issue as SchoolItem["issue"] };
  });
  let personalRequirements: SchoolSnapshot["personalRequirements"];
  if (data.personalRequirements !== undefined) {
    const personal = data.personalRequirements as Record<string, unknown> | null;
    if (!personal || typeof personal !== "object" || !(personal.certification === null || personal.certification === "none" || certificationOptions.includes(personal.certification as string)) || !["unknown", "met", "short"].includes(String(personal.thesis))) throw new Error("자격증과 논문 입력을 확인해주세요.");
    personalRequirements = { certification: personal.certification as string | null, thesis: personal.thesis as "unknown" | "met" | "short" };
  }
  return { version: 1, observedOn: data.observedOn, format: data.format as SchoolTableDraft["format"], multiMajor: data.multiMajor as SchoolTableDraft["multiMajor"], items: reconcileTopicItems(completeSchoolItems(items)), unsupported: data.unsupported === true, ...(personalRequirements && { personalRequirements }) };
}

/** One observation replaces the previous baseline. No courses, activities, or aggregates are added. */
export function replaceSchoolSnapshot(previous: SchoolSnapshot | null, next: SchoolSnapshot) {
  const normalized = normalizeSchoolSnapshot(next);
  return previous && JSON.stringify(previous) === JSON.stringify(normalized) ? previous : normalized;
}

export function evaluateSchoolSnapshot(snapshot: SchoolSnapshot): SchoolEvaluation {
  const items = completeSchoolItems(snapshot.items);
  const results = reconcileTopicItems(snapshot.multiMajor === "none" ? items.map(withOfficialTarget) : items).map(observation => {
    let item = observation;
    const personal = snapshot.personalRequirements;
    if (item.id === "certification" && personal?.certification) {
      item = { ...item, acquired: personal.certification === "none" ? 0 : 1, required: 1, state: personal.certification === "none" ? "short" : "met", basis: "confirmed", issue: null };
    }
    if (item.id === "thesis" && personal && personal.thesis !== "unknown") {
      item = { ...item, acquired: personal.thesis === "met" ? 1 : 0, required: 1, state: personal.thesis, basis: "confirmed", issue: null };
    }
    if (item.id === "major-a") item = { ...item, label: "전공(전공+전기+전선+학기+학공)" };
    if (item.id === "major-b") item = { ...item, label: "전공필수" };
    const state = schoolItemState(item);
    const status = item.basis !== "confirmed" ? item.basis : state === "unknown" ? "needs_review" as const : state;
    const remaining = status !== "needs_review" && item.acquired !== null && item.required !== null ? Math.max(0, item.required - item.acquired) : null;
    return { ...item, status, remaining, informational: item.id === "major-a" && item.required === null && item.acquired !== null && !item.issue };
  });
  const total = results.find(item => item.id === "total");
  const hexa = results.find(item => item.id === "hexa");
  const hexaPending = results.find(item => item.id === "hexa-pending");
  const required = results.filter(item => item.kind === "course");
  const courseListsMissing = ["basic", "core"].some(section => !required.some(item => item.section === section)) || results.some(item => ["basic-courses", "core-courses"].includes(item.id) && item.status === "needs_review");
  const confirmed = results.filter(item => item.basis === "confirmed" && !item.informational && item.kind !== "topic");
  const earned = total?.issue ? null : total?.acquired ?? null;
  return {
    observedOn: snapshot.observedOn, multiMajor: snapshot.multiMajor, results,
    status: snapshot.unsupported || snapshot.multiMajor === "unknown" || !confirmed.length || confirmed.some(item => item.status === "needs_review") ? "needs_review" : confirmed.some(item => item.status === "short") || required.some(item => item.basis !== "confirmed") ? "short" : "met",
    credits: { earned, withPlan: earned },
    hexa: { recognized: hexa?.issue ? null : hexa?.acquired ?? null, pending: hexaPending?.issue ? null : hexaPending?.acquired ?? null },
    summary: {
      remainingCredits: total?.remaining ?? null,
      missingRequiredCourses: required.filter(item => item.status === "short" || item.basis !== "confirmed").map(item => item.label),
      requiredCoursesNeedReview: courseListsMissing || required.some(item => item.status === "needs_review"),
      hexaRemaining: hexa?.remaining ?? null,
    },
  };
}
