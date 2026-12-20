import { GraduationView } from "@/components/graduation/graduation-view";
import { saveSchoolSnapshotAction } from "@/app/actions/graduation";
import { redirect } from "next/navigation";
import { loadCurrentSchoolSnapshot } from "@/lib/graduation/server";

export const metadata = { title: "졸업 체크" };

export default async function GraduationPage() {
  const result = await loadCurrentSchoolSnapshot();
  if (result.status === "unauthenticated") redirect("/login?next=%2Fgraduation");

  return <GraduationView key={result.userId ?? result.status} accountId={result.userId} initialSnapshot={result.snapshot} initialRevision={result.revision} snapshotStatus={result.status} saveAction={saveSchoolSnapshotAction} />;
}
