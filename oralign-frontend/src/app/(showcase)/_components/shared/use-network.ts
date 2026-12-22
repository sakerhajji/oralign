"use client";

import { useEffect, useState } from "react";
import { fetchPractitioners } from "../../_lib/finder";
import { summarizeNetwork, type Network } from "../../_lib/network";

let pending: Promise<Network | null> | null = null;

/**
 * The network the server rendered or, when the API was out of reach while
 * the page was being built (every image build), the same figures read once
 * in the browser. Null until they are known: callers then show nothing.
 */
export function useNetwork(initial: Network | null): Network | null {
  const [network, setNetwork] = useState(initial);
  useEffect(() => {
    if (initial) return;
    let alive = true;
    pending ??= fetchPractitioners({ limit: 100 })
      .then((res) => summarizeNetwork(res.data))
      .catch(() => {
        pending = null;
        return null;
      });
    void pending.then((found) => {
      if (alive && found) setNetwork(found);
    });
    return () => {
      alive = false;
    };
  }, [initial]);
  return network;
}
