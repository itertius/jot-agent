"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

const INTERVAL_MS = 8_000;

/**
 * Keeps every open jot page up to date. While the tab is visible it asks the server
 * every few seconds whether anything changed (from any device, the REST API or an
 * agent) and re-renders the page when it did. Tabs on the same device tell each
 * other right away. Hidden tabs do not poll; they check as soon as they come back.
 */
export function LiveSync() {
  const router = useRouter();
  const stamp = useRef<string | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("jot-sync") : null;

    const check = async (fromPeer = false) => {
      if (busy.current || document.visibilityState !== "visible") return;
      busy.current = true;
      try {
        const res = await fetch("/api/sync", { cache: "no-store" });
        if (!res.ok) return;
        const { stamp: next } = (await res.json()) as { stamp: string };
        if (stamp.current !== null && next !== stamp.current) {
          router.refresh();
          if (!fromPeer) channel?.postMessage("changed");
        }
        stamp.current = next;
      } catch {
        // offline or server busy: try again on the next tick
      } finally {
        busy.current = false;
      }
    };

    const onVisible = () => void check();
    const timer = window.setInterval(onVisible, INTERVAL_MS);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    window.addEventListener("online", onVisible);
    if (channel) channel.onmessage = () => void check(true);
    void check();

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      window.removeEventListener("online", onVisible);
      channel?.close();
    };
  }, [router]);

  return null;
}
