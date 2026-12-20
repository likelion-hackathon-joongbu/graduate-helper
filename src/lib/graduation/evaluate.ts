import type {
  CourseRecord, CreditCategory, EvaluationMode, GraduationCriteria, GraduationEvaluation,
  GraduationRule, GraduationStudent, RequirementResult,
} from "../../types/graduation";

const categories: CreditCategory[] = ["general_basic", "general_core", "general_elective", "major_basic", "major_career", "major_required", "major_elective", "elective"];
const courseStates = ["completed", "in_progress", "planned", "cancelled", "failed"];
const pointsAreValid = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;
const sumCredits = (courses: CourseRecord[]) => courses.reduce((total, course) => total + course.credits, 0);

function duplicateKeys(records: { id: string; key: string }[]) {
  const ids = new Set<string>();
  const keys = new Set<string>();
  const duplicates = new Set<string>();
  for (const record of records) {
    if (ids.has(record.id)) duplicates.add(`id:${record.id}`);
    if (keys.has(record.key)) duplicates.add(`key:${record.key}`);
    ids.add(record.id);
    keys.add(record.key);
  }
  return duplicates;
}

function collectCourses(student: GraduationStudent, mode: EvaluationMode) {
  const issues: string[] = [];
  const eligible = student.courses.filter(course => {
    if (!courseStates.includes(course.status)) issues.push(`${course.courseCode} 이수 상태 확인 필요`);
    return course.status === "completed" || (mode === "plan" && ["in_progress", "planned"].includes(course.status));
  });
  const duplicates = duplicateKeys(eligible.map(course => ({ id: course.id, key: course.courseCode })));
  const equivalents = duplicateKeys(eligible.filter(course => course.equivalenceKey).map(course => ({ id: course.id, key: course.equivalenceKey! })));
  const courses = eligible.filter(course => {
    const duplicate = duplicates.has(`id:${course.id}`) || duplicates.has(`key:${course.courseCode}`) ||
      (course.equivalenceKey && equivalents.has(`key:${course.equivalenceKey}`));
    if (!course.id || !course.courseCode || !pointsAreValid(course.credits) || !categories.includes(course.category) || duplicate || course.recognitionUncertain) {
      issues.push(`${course.name ?? course.courseCode ?? course.id} 학점 인정 확인 필요 (중복·재수강·이수구분·학점 확인)`);
      return false;
    }
    return true;
  });
  return { courses, issues };
}

function collectHexa(student: GraduationStudent) {
  const totals = { recognized: 0, pending: 0, planned: 0 };
  const issues: string[] = [];
  const duplicates = duplicateKeys(student.hexa.map(record => ({ id: record.id, key: record.activityId })));
  for (const record of student.hexa) {
    const points = record.status === "recognized" ? record.recognizedPoints : record.expectedPoints;
    if (!record.id || !record.activityId || duplicates.has(`id:${record.id}`) || duplicates.has(`key:${record.activityId}`) ||
      !pointsAreValid(points) || !["recognized", "pending", "planned"].includes(record.status)) {
      issues.push(`${record.title} HEXA 인정 기록 확인 필요`);
      continue;
    }
    totals[record.status] += points;
  }
  return { totals, issues };
}

function measureRule(rule: GraduationRule, courses: CourseRecord[], student: GraduationStudent, hexaPoints: number) {
  const selected = rule.categories ? courses.filter(course => rule.categories!.includes(course.category)) : courses;
  switch (rule.kind) {
    case "credits": return { current: sumCredits(selected), target: rule.target, unit: "학점" as const, valid: !rule.categories || rule.categories.length > 0 };
    case "required_course": return { current: Number(courses.some(course => course.courseCode === rule.courseCode)), target: 1, unit: "과목" as const, valid: Boolean(rule.courseCode) };
    case "topic_count": return {
      current: new Set(selected.filter(course => course.credits > 0 && rule.topicGroups?.includes(course.topicGroup ?? "")).map(course => course.topicGroup)).size,
      target: rule.target, unit: "주제군" as const, valid: Boolean(rule.categories?.length && rule.topicGroups?.length),
    };
    case "hexa": return { current: hexaPoints, target: rule.target, unit: "점" as const, valid: true };
    case "separate": return { current: Number(student.separate.some(record => record.ruleId === rule.id && record.status === "recognized")), target: 1, unit: "건" as const, valid: true };
    default: return { current: 0, target: undefined, unit: "건" as const, valid: false };
  }
}

/** Shared pure evaluator for C and A. B/D supply records through GraduationStudent. */
export function evaluateGraduation(criteria: GraduationCriteria, student: GraduationStudent, mode: EvaluationMode = "confirmed"): GraduationEvaluation {
  if (!["confirmed", "plan"].includes(mode)) throw new Error("Unknown evaluation mode");
  const scopeMatches = Object.entries(criteria.scope).every(([key, value]) => student.scope[key as keyof typeof student.scope] === value);
  const confirmed = collectCourses(student, "confirmed");
  const planned = collectCourses(student, "plan");
  const selected = mode === "confirmed" ? confirmed : planned;
  const hexa = collectHexa(student);
  const generalCredits = sumCredits(selected.courses.filter(course => course.category.startsWith("general_")));
  const aboveGeneralLimit = generalCredits > 46;
  const missingTopics = selected.courses.some(course => course.category === "general_elective" && course.credits > 0 &&
    !criteria.rules.find(rule => rule.kind === "topic_count")?.topicGroups?.includes(course.topicGroup ?? ""));
  const issues = [...selected.issues, ...hexa.issues];
  if (!scopeMatches) issues.push("학생 정보와 적용 기준이 다릅니다. 전공·입학연도·캠퍼스·단일전공·일반 신입학 적용 범위를 확인해주세요.");
  if (aboveGeneralLimit) issues.push("교양 46학점 초과 기록의 인정 범위와 필수 이수 예외 적용을 학교에서 확인해주세요.");
  if (missingTopics) issues.push("자유교양 과목의 주제군 분류 확인이 필요합니다.");
  const results: RequirementResult[] = criteria.rules.map(rule => {
    const hexaPoints = hexa.totals.recognized + (mode === "plan" ? hexa.totals.pending + hexa.totals.planned : 0);
    const measurement = measureRule(rule, selected.courses, student, hexaPoints);
    const courseRule = ["credits", "required_course", "topic_count"].includes(rule.kind);
    const creditLimitUnclear = aboveGeneralLimit && (rule.id === "total" || rule.categories?.some(category => category.startsWith("general_")));
    const recordsUnclear = (courseRule && selected.issues.length > 0) || creditLimitUnclear ||
      (rule.kind === "hexa" && hexa.issues.length > 0) || (rule.kind === "topic_count" && missingTopics);
    const sourceKnown = rule.source.verified && Boolean(rule.source.title && rule.source.reference && (rule.source.document || rule.source.url));
    const known = scopeMatches && measurement.valid && !recordsUnclear && pointsAreValid(measurement.target) &&
      (criteria.dataMode === "demo" || sourceKnown);
    const remaining = known ? Math.max(0, measurement.target! - measurement.current) : null;
    return {
      id: rule.id, label: rule.label, kind: rule.kind, current: measurement.current, target: measurement.target ?? null,
      remaining, unit: measurement.unit, status: remaining === null ? "needs_review" : remaining > 0 ? "short" : "met",
      description: rule.description, source: rule.source,
    };
  });
  return {
    mode, dataMode: criteria.dataMode, isExample: student.isExample,
    status: issues.length > 0 || !results.length || results.some(rule => rule.status === "needs_review") ? "needs_review" : results.some(rule => rule.status === "short") ? "short" : "met",
    issues: [...new Set(issues)], results,
    credits: { earned: sumCredits(confirmed.courses), withPlan: sumCredits(planned.courses) }, hexa: hexa.totals,
    summary: {
      remainingCredits: results.find(rule => rule.id === "total")?.remaining ?? null,
      missingRequiredCourses: results.filter(rule => rule.kind === "required_course" && rule.status !== "met").map(rule => rule.label),
      requiredCoursesNeedReview: results.some(rule => (rule.kind === "required_course" || rule.kind === "manual_review") && rule.status === "needs_review"),
      hexaRemaining: results.find(rule => rule.kind === "hexa")?.remaining ?? null,
    },
  };
}
