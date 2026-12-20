import type { DashboardData } from "@/types/dashboard";

import type { ActivityOffer, HexaRecord } from "@/types/graduation";

export type Activity = ActivityOffer & {
  category: string;
  description: string;
  schedule?: string;
  pointDetails?: string;
};

export type Participation = Omit<HexaRecord, "status" | "recognizedPoints" | "expectedPoints"> & (
  | { status: "recognized"; recognizedPoints: number }
  | { status: "planned" | "pending"; expectedPoints: number }
);

export function changeRecord(records: Participation[], activity: Pick<Activity, "id" | "title">,
  status: Participation["status"] | "none", points: number): Participation[] {
  const others = records.filter(r => r.activityId !== activity.id);
  if (status === "none") return others;
  if (!Number.isFinite(points) || points < 0) throw new RangeError("점수를 확인하세요.");
  const id = records.find(r => r.activityId === activity.id)?.id ?? "hexa-" + activity.id;
  const base = { id, activityId: activity.id, title: activity.title };
  return [...others, status === "recognized"
    ? { ...base, status, recognizedPoints: points }
    : { ...base, status, expectedPoints: points }];
}

export function summarize(records: Participation[]) {
  const totals = { recognizedPoints: 0, pendingPoints: 0, plannedPoints: 0, review: false };
  const ids = new Set<string>();
  const recordIds = new Set<string>();
  const duplicateRecords = new Set<string>();
  const duplicates = new Set<string>();
  for (const r of records) {
    if (ids.has(r.activityId)) duplicates.add(r.activityId);
    ids.add(r.activityId);
    if (recordIds.has(r.id)) duplicateRecords.add(r.id);
    recordIds.add(r.id);
  }
  for (const r of records) {
    const points = r.status === "recognized" ? r.recognizedPoints : r.expectedPoints;
    if (!r.id || !r.activityId || duplicates.has(r.activityId) || duplicateRecords.has(r.id) ||
        !Number.isFinite(points) || points < 0) {
      totals.review = true;
      continue;
    }
    if (r.status === "recognized") totals.recognizedPoints += r.recognizedPoints;
    else if (r.status === "pending") totals.pendingPoints += r.expectedPoints;
    else totals.plannedPoints += r.expectedPoints;
  }
  return totals;
}

export function searchActivities(offers: Activity[], query: string, category: string) {
  const term = query.trim().toLowerCase();
  return offers.filter(a => (!category || category === a.category) &&
    [a.title, a.category, a.description].some(value => value.toLowerCase().includes(term)));
}

export function activityDashboard(offers: Activity[], records: Participation[], saved: string[],
  interest: string): Pick<DashboardData, "hexa" | "recommendations"> {
  const { recognizedPoints, pendingPoints } = summarize(records);
  const categories = new Set(offers.filter(a => saved.includes(a.id)).map(a => a.category));
  const rank = (a: Activity) => a.category === interest ? 2 : categories.has(a.category) ? 1 : 0;
  const recommendations = offers.filter(a => !saved.includes(a.id) &&
    !records.some(r => r.activityId === a.id))
    .sort((a,b) => rank(b) - rank(a))
    .slice(0, 3)
    .map(a => ({
      id: a.id, title: a.title, category: a.category,
      reason: rank(a) === 2 ? "선택한 관심 분야와 일치해요." :
        rank(a) === 1 ? "저장한 활동과 같은 분야예요." : a.description,
    }));
  return { hexa: { recognizedPoints, pendingPoints }, recommendations };
}
