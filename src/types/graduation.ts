export type CourseStatus = "completed" | "in_progress" | "planned" | "cancelled" | "failed";
export type CreditCategory = "general_basic" | "general_core" | "general_elective" | "major_basic" | "major_career" | "major_required" | "major_elective" | "elective";

/** B supplies normalized course records, with school-confirmed equivalence when available. */
export interface CourseRecord {
  id: string;
  courseCode: string;
  name?: string;
  credits: number;
  category: CreditCategory;
  topicGroup?: string;
  status: CourseStatus;
  equivalenceKey?: string;
  recognitionUncertain?: boolean;
}

export interface RequirementSource {
  title: string;
  document?: string;
  url?: string;
  reference: string;
  asOf: string;
  verified: boolean;
}

export interface GraduationScope {
  campus: string;
  major: string;
  admissionYear: number;
  track: "single";
  admissionType: "freshman";
  studentType: "domestic";
}

export type RuleKind = "credits" | "required_course" | "topic_count" | "hexa" | "separate" | "manual_review";
export interface GraduationRule {
  id: string;
  label: string;
  kind: RuleKind;
  target?: number;
  categories?: CreditCategory[];
  courseCode?: string;
  topicGroups?: string[];
  description?: string;
  source: RequirementSource;
}

export interface GraduationCriteria {
  id: string;
  dataMode: "official" | "demo";
  scope: GraduationScope;
  reviewedOn: string;
  rules: GraduationRule[];
}

/** D's announcement data. Saving or applying to an offer does not create recognition. */
export interface ActivityOffer {
  id: string;
  title: string;
  advertisedHexaPoints?: number;
  source: RequirementSource;
}

export interface HexaRecord {
  id: string;
  activityId: string;
  title: string;
  status: "recognized" | "pending" | "planned";
  recognizedPoints?: number;
  expectedPoints?: number;
  evidence?: string;
}

export interface SeparateRecord {
  id: string;
  ruleId: string;
  status: "recognized" | "pending" | "planned";
  note: string;
  evidence?: string;
}

export interface GraduationStudent {
  isExample: boolean;
  scope: GraduationScope;
  courses: CourseRecord[];
  hexa: HexaRecord[];
  separate: SeparateRecord[];
}

export type EvaluationMode = "confirmed" | "plan";
export type RequirementStatus = "met" | "short" | "needs_review";
export interface RequirementResult {
  id: string;
  label: string;
  kind: RuleKind;
  status: RequirementStatus;
  current: number;
  target: number | null;
  remaining: number | null;
  unit: "학점" | "과목" | "주제군" | "점" | "건";
  description?: string;
  source: RequirementSource;
}

export interface GraduationEvaluation {
  mode: EvaluationMode;
  dataMode: GraduationCriteria["dataMode"];
  isExample: boolean;
  status: RequirementStatus;
  issues: string[];
  results: RequirementResult[];
  credits: { earned: number; withPlan: number };
  hexa: { recognized: number; pending: number; planned: number };
  summary: {
    remainingCredits: number | null;
    missingRequiredCourses: string[];
    requiredCoursesNeedReview: boolean;
    hexaRemaining: number | null;
  };
}
