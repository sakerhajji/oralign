/**
 * Patient stories for the home page: only the ones sent through the form of
 * /communaute (or written by an admin in the dashboard) AND approved there.
 * Nothing is hardcoded: with no approved story the home shows an invitation.
 *
 * Used by the server render and by the browser (when the API was out of
 * reach while the page was built), so it takes the API base as an argument.
 */

/** How many the home shows; the rest is read on /communaute. */
const HOME_STORIES = 3;

export type Story = {
  id: string;
  /** First name and last-name initial: all the author agreed to publish. */
  name: string;
  city: string | null;
  isParent: boolean;
  done: boolean;
  text: string;
};

export type Stories = readonly Story[];

type ApprovedRow = {
  id: string;
  firstName: string;
  lastNameInitial: string;
  city: string | null;
  role: string;
  treatmentStatus: string;
  journey: string;
  message: string | null;
};

export async function fetchStories(apiBase: string, init?: RequestInit): Promise<Stories> {
  const res = await fetch(`${apiBase}/community-submissions/approved`, {
    headers: { Accept: "application/json" },
    ...init,
  });
  if (!res.ok) throw new Error(`stories_failed_${res.status}`);
  const rows = (await res.json()) as ApprovedRow[];
  if (!Array.isArray(rows)) throw new Error("stories_not_a_list");
  return rows.slice(0, HOME_STORIES).map((row) => ({
    id: row.id,
    name: `${row.firstName} ${row.lastNameInitial}`.trim(),
    city: row.city,
    isParent: row.role === "parent",
    done: row.treatmentStatus === "completed",
    text: (row.message || row.journey).trim(),
  }));
}

const REVALIDATE_SECONDS = 300;

/** Server read; null when the API is out of reach (the browser then asks). */
export async function getStories(): Promise<Stories | null> {
  const base =
    process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000/api";
  try {
    return await fetchStories(base.replace(/\/$/, ""), {
      next: { revalidate: REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    return null;
  }
}
