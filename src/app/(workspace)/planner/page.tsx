import { PlannerView } from "@/components/planner/planner-view";
import { loadCurrentSchoolSnapshot } from "@/lib/graduation/server";

export const metadata = { title: "내 계획" };

export default async function PlannerPage() {
  const { snapshot, status } = await loadCurrentSchoolSnapshot();
  return <PlannerView snapshot={snapshot} snapshotStatus={status} />;
}
