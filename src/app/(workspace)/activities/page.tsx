import { ActivitiesView } from "@/components/activities/view";
import { loadCurrentSchoolSnapshot } from "@/lib/graduation/server";

export const metadata = { title: "교내 활동" };

export default async function ActivitiesPage() {
  const { snapshot } = await loadCurrentSchoolSnapshot();
  return <ActivitiesView snapshot={snapshot} />;
}
