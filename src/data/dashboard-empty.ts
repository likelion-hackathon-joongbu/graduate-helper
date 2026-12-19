import type { DashboardData } from "@/types/dashboard";

/** Empty authenticated state. Example fixtures are only rendered by /demo. */
export const emptyDashboardData: DashboardData = {
  isExample: false,
  student: { major: null, admissionYear: null },
  credits: { earned: null, withPlan: null },
  creditAreas: [],
  hexa: { recognizedPoints: null, pendingPoints: null },
  recommendations: [],
  upcoming: [],
  tasks: [],
};
