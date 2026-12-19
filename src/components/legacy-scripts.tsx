"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    EVENTS_DATA?: unknown;
    
    
  }
}

function load(src: string): Promise<void> {
  return new Promise((resolve) => {
    if (document.querySelector(`script[data-legacy="${src}"]`)) return resolve();
    const s = document.createElement("script");
    s.src = src;
    s.async = false;
    s.dataset.legacy = src;
    s.onload = () => resolve();
    s.onerror = () => resolve(); // a failed CDN script shouldn't stop the rest (the pages show a fallback)
    document.body.appendChild(s);
  });
}

/**
 * Runs the site's interactive browser scripts (filters, calendar, maps, share and support boxes) after React
 * <script id="ttc-data"> JSON block that the page rendered on the server.
 */
export function LegacyScripts({ src }: { src: string[] }) {
  useEffect(() => {
    let stop = false;
    const blob = document.getElementById("ttc-data");
    if (blob) {
      try {
        const d = JSON.parse(blob.textContent || "{}");
        if (d.events) window.EVENTS_DATA = d.events;
      } catch {
        /* the scripts show their own empty states */
      }
    }
    (async () => {
      for (const s of src) {
        if (stop) return;
        await load(s);
      }
    })();
    return () => {
      stop = true;
    };
  }, [src]);
  return null;
}
