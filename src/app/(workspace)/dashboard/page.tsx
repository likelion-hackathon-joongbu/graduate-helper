import { DashboardView } from "@/components/dashboard/dashboard-view";
import { redirect } from "next/navigation";
import { loadCurrentSchoolSnapshot } from "@/lib/graduation/server";

export const metadata = { title: "홈" };

export default async function DashboardPage() {
  const result = await loadCurrentSchoolSnapshot();
  if (result.status === "unauthenticated") redirect("/login?next=%2Fdashboard");

  return <DashboardView key={result.userId ?? result.status} snapshot={result.snapshot} snapshotStatus={result.status} />;
}
