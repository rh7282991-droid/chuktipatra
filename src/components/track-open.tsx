"use client";

import { useEffect } from "react";

/**
 * Tells the server that a person has the shared link on screen. Done from the
 * browser because WhatsApp, Messenger and email scanners fetch links by
 * themselves to build previews; counting page requests would count them too.
 */
export function TrackOpen({ kind, token }: { kind: "proposal" | "invoice"; token: string }) {
  useEffect(() => {
    let sent = false;
    const report = () => {
      if (sent || document.visibilityState !== "visible") return;
      sent = true;
      fetch("/api/opened", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, token }),
        keepalive: true,
      }).catch(() => {});
    };
    report();
    document.addEventListener("visibilitychange", report);
    return () => document.removeEventListener("visibilitychange", report);
  }, [kind, token]);
  return null;
}
