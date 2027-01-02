"use client";

import { useEffect } from "react";

// Old links from the previous site (/#inbox, /#answers, /#talk) land on the section or page that
// now covers them. Fragments never reach the server, so this runs in the browser.
const MAP: Record<string, string> = { "#inbox": "#what", "#answers": "/features/knowledge", "#talk": "#demo", "#hear": "#demo", "#messages": "#what", "#mcp": "/integrations/mcp" };

export function LegacyAnchors({ prefix = "" }: { prefix?: string }) {
  useEffect(() => {
    const to = MAP[window.location.hash];
    if (!to) return;
    if (to.startsWith("#")) { window.history.replaceState(null, "", to); document.querySelector(to)?.scrollIntoView(); }
    else window.location.replace(`${prefix}${to}`);
  }, [prefix]);
  return null;
}
