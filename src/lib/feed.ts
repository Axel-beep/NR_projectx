// Shared by the canteen page (server) and PhotoFeed (browser).
// Must NOT live in a "use client" file: the server can't read values from those.
export type Report = {
  id: string;
  photo_path: string;
  thumb_path: string;
  status: "quiet" | "busy" | "packed" | null;
  created_at: string;
};

export const REPORT_COLUMNS = "id, photo_path, thumb_path, status, created_at";
