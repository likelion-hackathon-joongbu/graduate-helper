export type CreditAreaExample = {
  id: string;
  label: string;
  earnedCredits: number | null;
  plannedCredits: number | null;
  note: string;
};

export type ActivityRecommendationExample = {
  id: string;
  title: string;
  category: string;
  reason: string;
};

export type DashboardItemExample = {
  id: string;
  title: string;
  dateLabel: string;
  detail: string;
  kind: "schedule" | "task";
};

/** Dashboard display contract. Replace the example provider when team APIs are ready. */
export type DashboardData = {
  isExample: boolean;
  student: {
    major: string | null;
    admissionYear: number | null;
  };
  credits: {
    earned: number | null;
    withPlan: number | null;
  };
  creditAreas: CreditAreaExample[];
  hexa: {
    recognizedPoints: number | null;
    pendingPoints: number | null;
  };
  recommendations: ActivityRecommendationExample[];
  upcoming: DashboardItemExample[];
  tasks: DashboardItemExample[];
};
