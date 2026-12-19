export type ProfileActionState = {
  status: "idle" | "success" | "error";
  message: string;
  fieldErrors?: { name?: string; department?: string; admissionYear?: string; interests?: string };
};

export const initialProfileActionState: ProfileActionState = { status: "idle", message: "" };

export function getDisplayName(metadata: Record<string, unknown> | undefined): string {
  const value = metadata?.display_name ?? metadata?.full_name;
  return typeof value === "string" && value.trim().length <= 50 ? value.trim() : "";
}
