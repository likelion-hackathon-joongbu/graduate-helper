import type { RequirementSource } from "./graduation";

export type SchoolSection = "major" | "general" | "basic" | "core" | "topics" | "hexa" | "multi" | "unknown";
export type SchoolItemKind = "credits" | "course" | "topic" | "topic_count" | "hexa" | "check";
export type SchoolIssue = "missing" | "conflict" | "unsupported" | null;
export interface SchoolItem {
  id: string;
  section: SchoolSection;
  kind: SchoolItemKind;
  label: string;
  acquired: number | null;
  required: number | null;
  unit: "학점" | "점" | "과목" | "주제군" | "건";
  state: "met" | "short" | "unknown";
  basis: "confirmed" | "planned" | "pending";
  issue: SchoolIssue;
}

/** Contains only normalized observations, never clipboard HTML/text or identity fields. */
export interface SchoolTableDraft {
  format: "html" | "markdown" | "tsv" | "unsupported";
  multiMajor: "none" | "applied" | "unknown";
  items: SchoolItem[];
  unsupported: boolean;
}
export interface SchoolSnapshot extends SchoolTableDraft {
  version: 1;
  observedOn: string;
  personalRequirements?: PersonalRequirements;
}
export interface PersonalRequirements {
  certification: string | null;
  thesis: "unknown" | "met" | "short";
}
export interface SchoolResult extends SchoolItem {
  requiredSource?: RequirementSource;
  requirementDescription?: string;
  status: "met" | "short" | "needs_review" | "planned" | "pending";
  remaining: number | null;
  informational?: boolean;
}
export interface SchoolEvaluation {
  status: "met" | "short" | "needs_review";
  observedOn: string;
  multiMajor: SchoolTableDraft["multiMajor"];
  results: SchoolResult[];
  credits: { earned: number | null; withPlan: number | null };
  hexa: { recognized: number | null; pending: number | null };
  summary: {
    remainingCredits: number | null;
    missingRequiredCourses: string[];
    requiredCoursesNeedReview: boolean;
    hexaRemaining: number | null;
  };
}
