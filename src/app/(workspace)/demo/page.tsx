import { redirect } from "next/navigation";

export const metadata = { title: "GradHelper" };

export default function DemoPage() {
  redirect("/dashboard");
}
