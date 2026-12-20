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
  const normalized: Participation[] = records.map(record => {
    if (!record || typeof record.id !== "string" || !record.id || typeof record.activityId !== "string" || !record.activityId || !["recognized", "pending", "planned"].includes(record.status)) throw new Error("참여 기록을 확인해주세요.");
    const points = record.status === "recognized" ? record.recognizedPoints : record.expectedPoints;
    if (typeof points !== "number" || !Number.isFinite(points) || points < 0 || points > 10000) throw new Error("활동 점수를 확인해주세요.");
    const current = offers.find(offer => offer.id === record.activityId);
    const storedTitle = typeof record.title === "string" ? record.title.trim() : "";
    const base = { id: record.id, activityId: record.activityId, title: current?.title || storedTitle || `이전 활동 (${record.activityId})` };
    return record.status === "recognized" ? { ...base, status: "recognized", recognizedPoints: points } : { ...base, status: record.status, expectedPoints: points };
  });
  return { saved: [...new Set(saved)], records: normalized, interest };
}

export function getArchivedActivities(saved: string[], records: Participation[]) {
  const currentIds = new Set(offers.map(offer => offer.id));
  return [...new Set([...saved, ...records.map(record => record.activityId)])]
    .filter(id => !currentIds.has(id))
    .map(id => {
      const record = records.find(item => item.activityId === id);
      return { id, title: record?.title || `이전 관심 활동 (${id})`, record, saved: saved.includes(id) };
    });
}
