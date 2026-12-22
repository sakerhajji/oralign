"use client";

import { useEffect, useState } from "react";
import { fetchStories, type Stories } from "../../_lib/stories";

/**
 * The stories the server rendered or, when the API was out of reach while
 * the page was being built, the same ones read once in the browser.
 */
export function useStories(initial: Stories | null): Stories | null {
  const [stories, setStories] = useState(initial);
  useEffect(() => {
    if (initial) return;
    let alive = true;
    const base = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000/api").replace(/\/$/, "");
    fetchStories(base)
      .then((found) => {
        if (alive) setStories(found);
      })
      .catch(() => {
        // The section keeps its invitation: nothing to tell the visitor.
      });
    return () => {
      alive = false;
    };
  }, [initial]);
  return stories;
}
