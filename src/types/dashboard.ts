export type CreditAreaExample = {
  id: string;
  label: string;
  earnedCredits: number;
  plannedCredits: number;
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
  isExample: true;
  student: {
    major: string;
    admissionYear: number;
  };
  credits: {
    earned: number;
    withPlan: number;
  };
  creditAreas: CreditAreaExample[];
  hexa: {
    recognizedPoints: number;
    pendingPoints: number;
  };
  recommendations: ActivityRecommendationExample[];
  upcoming: DashboardItemExample[];
  tasks: DashboardItemExample[];
};
