import type { Course } from "../courses";
import type { Participation } from "../activities";
import type { SchoolItem, SchoolSnapshot } from "../../types/graduation-table";
import { evaluateSchoolSnapshot } from "./school-snapshot";

const normalizeName = (name: string) => name.normalize("NFKC").toLowerCase().replace(/[\s·,()[\]]/g, "");
const areas: Record<string, string[]> = {
  general_basic: ["general-basic", "general-total"],
  general_core: ["general-core", "general-total"],
  general_elective: ["general-elective", "general-total"],
  major_basic: ["major-a", "major-total"],
  major_career: ["major-a", "major-total"],
  major_required: ["major-b", "major-total"],
  major_elective: ["major-a", "major-total"],
  elective: [],
};

/** An in-memory completion scenario. The school snapshot and personal records stay immutable. */
export function projectSchoolCompletion(snapshot: SchoolSnapshot, courses: Course[], records: Participation[]) {
  const confirmed = evaluateSchoolSnapshot(snapshot);
  const items: SchoolItem[] = confirmed.results.map(item => ({ ...item }));
  const changes = new Map<string, number>();
  const changedSections = new Set<string>();
  let topicChanged = false;
  const active = courses.filter(course => !["cancelled", "failed"].includes(course.status));
  const duplicates = (course: Course) =>
    active.filter(other => other.id === course.id).length > 1 ||
    active.filter(other => normalizeName(other.courseCode) === normalizeName(course.courseCode)).length > 1 ||
    active.filter(other => other.category === course.category && normalizeName(other.name) === normalizeName(course.name)).length > 1 ||
    Boolean(course.equivalenceKey && active.filter(other => other.equivalenceKey === course.equivalenceKey).length > 1);
  const current = courses.filter(course => course.status === "in_progress");
  const included = current.filter(course => course.id && course.courseCode && course.credits !== null && Number.isFinite(course.credits) && course.credits >= 0 && course.category && areas[course.category] && !duplicates(course));
  const add = (id: string, amount: number) => changes.set(id, (changes.get(id) ?? 0) + amount);
  for (const course of included) {
    const section = course.category === "general_basic" ? "basic" : course.category === "general_core" ? "core" : null;
    // A school-confirmed equivalent required subject could be a retake. Keep its credit unchanged.
    const matches = items.filter(item => item.kind === "course" && item.section === section && item.label.split(/[,，]/).some(label => normalizeName(label) === normalizeName(course.name)));
    if (matches.some(item => item.state === "met")) continue;
    add("total", course.credits!);
    for (const id of areas[course.category!]) add(id, course.credits!);
    if (matches.length === 1 && !matches[0].issue) {
      Object.assign(matches[0], { acquired: course.credits, state: "met", basis: "confirmed" });
      if (section) changedSections.add(section);
    }
    if (course.category === "general_elective" && course.topicGroup) {
      const topic = items.find(item => item.kind === "topic" && normalizeName(item.label) === normalizeName(course.topicGroup!));
      if (topic && !topic.issue) {
        Object.assign(topic, { acquired: (topic.acquired ?? 0) + course.credits!, state: "met", basis: "confirmed" });
        topicChanged = true;
      }
    }
  }
  for (const item of items) {
    const extra = changes.get(item.id);
    if (extra && item.acquired !== null && !item.issue && item.basis === "confirmed") {
      item.acquired += extra;
      if (item.required !== null) item.state = item.acquired >= item.required ? "met" : "short";
    }
  }
  for (const section of ["basic", "core"]) {
    const subjects = items.filter(item => item.section === section && item.kind === "course");
    const summary = items.find(item => item.id === section + "-courses");
    if (changedSections.has(section) && summary && !summary.issue && subjects.length && subjects.every(item => item.state === "met" && !item.issue)) summary.state = "met";
  }
  const topics = items.filter(item => item.kind === "topic");
  const topicCount = items.find(item => item.kind === "topic_count");
  if (topicChanged && topicCount && !topicCount.issue && topics.length && topics.every(item => !item.issue)) {
    topicCount.acquired = topics.filter(item => item.state === "met" && item.basis === "confirmed").length;
    if (topicCount.required !== null) topicCount.state = topicCount.acquired >= topicCount.required ? "met" : "short";
  }
  const participation = records.filter(record => record.status !== "recognized" && Number.isFinite(record.expectedPoints) && record.expectedPoints >= 0 &&
    records.filter(other => other.activityId === record.activityId || other.id === record.id).length === 1);
  const points = participation.reduce((sum, record) => sum + (record.status === "recognized" ? 0 : record.expectedPoints), 0);
  const hexa = items.find(item => item.id === "hexa");
  if (points > 0 && hexa && !hexa.issue && hexa.acquired !== null && hexa.basis === "confirmed") {
    hexa.acquired += points;
    if (hexa.required !== null) hexa.state = hexa.acquired >= hexa.required ? "met" : "short";
  }
  const evaluation = evaluateSchoolSnapshot({ ...snapshot, items });
  const expectedIds = new Set(evaluation.results.filter(item => item.status === "met" && confirmed.results.find(original => original.id === item.id)?.status !== "met").map(item => item.id));
  return { confirmed, evaluation, expectedIds, courseCount: included.length, activityCount: participation.length,
    excludedCourses: current.length - included.length, recognitionReviewCount: included.filter(course => course.recognitionUncertain).length };
}
