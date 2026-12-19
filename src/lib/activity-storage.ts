import { offers } from "@/data/activities";
import type { Participation } from "./activities";

export type ActivityState = { saved: string[]; records: Participation[]; interest: string };
export const emptyActivityState: ActivityState = { saved: [], records: [], interest: "" };
export const activityKey = (userId: string) => `gradhelper.activities.v1.${userId}`;

export function parseActivityState(raw: string | null): ActivityState {
  if (raw === null) return emptyActivityState;
  const data: unknown = JSON.parse(raw);
  if (!data || typeof data !== "object") throw new Error("활동 기록 형식을 확인해주세요.");
  const { saved, records, interest } = data as ActivityState;
  if (!Array.isArray(saved) || !saved.every(id => typeof id === "string") || !Array.isArray(records) || typeof interest !== "string") throw new Error("활동 기록 형식을 확인해주세요.");
  const validIds = new Set(offers.map(offer => offer.id));
  const normalized: Participation[] = records.map(record => {
    if (!record || typeof record.id !== "string" || !record.id || !validIds.has(record.activityId) || !["recognized", "pending", "planned"].includes(record.status)) throw new Error("참여 기록을 확인해주세요.");
    const points = record.status === "recognized" ? record.recognizedPoints : record.expectedPoints;
    if (typeof points !== "number" || !Number.isFinite(points) || points < 0 || points > 10000) throw new Error("활동 점수를 확인해주세요.");
    const base = { id: record.id, activityId: record.activityId, title: offers.find(offer => offer.id === record.activityId)!.title };
    return record.status === "recognized" ? { ...base, status: "recognized", recognizedPoints: points } : { ...base, status: record.status, expectedPoints: points };
  });
  return { saved: [...new Set(saved.filter(id => validIds.has(id)))], records: normalized, interest };
}
