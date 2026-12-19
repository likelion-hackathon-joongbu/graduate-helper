import type { Course } from "@/lib/courses";

export const legacyCourseKey = "gradhelper.courses.v1";
export const courseKey = (userId: string) => `gradhelper.courses.v2.${userId}`;

function parseCourses(raw: string | null): Course[] {
  const parsed: unknown = raw ? JSON.parse(raw) : [];
  if (!Array.isArray(parsed) || !parsed.every(c => c && typeof c.id === "string" && typeof c.courseCode === "string" && Array.isArray(c.meetings))) throw new Error("invalid courses");
  return parsed as Course[];
}

export function readCourses(storage: Storage, userId: string) {
  return parseCourses(storage.getItem(courseKey(userId)));
}

// The old key has no owner. Do not read its contents until the user confirms ownership.
export function hasLegacyCourses(storage: Storage) {
  return storage.getItem(legacyCourseKey) !== null;
}

export function importLegacyCourses(storage: Storage, userId: string) {
  const raw = storage.getItem(legacyCourseKey);
  if (raw === null) throw new Error("기존 공용 기록을 찾을 수 없습니다.");
  const legacy = parseCourses(raw);
  const current = readCourses(storage, userId);
  const ids = new Set(current.map(c => c.id));
  const canvasIds = new Set(current.map(c => c.canvasCourseId).filter(Boolean));
  const added = legacy.filter(c => {
    if (ids.has(c.id) || (c.canvasCourseId && canvasIds.has(c.canvasCourseId))) return false;
    ids.add(c.id);
    if (c.canvasCourseId) canvasIds.add(c.canvasCourseId);
    return true;
  });
  storage.setItem(courseKey(userId), JSON.stringify([...current, ...added]));
  // Retain the unowned original, including when writing fails.
  return added.length;
}
