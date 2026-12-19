export type SnapshotActionResult =
  | { status: "success"; message: string }
  | { status: "error"; message: string };

export type SnapshotSaveAction = (value: unknown) => Promise<SnapshotActionResult>;

export type SnapshotLoadStatus = "ready" | "unavailable" | "error" | "unauthenticated";
