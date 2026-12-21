"use client";

import { useCallback, useEffect, useState } from "react";

const DEFAULT_MS = 60_000;

function readEndsAt(storageKey: string): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(storageKey);
    if (!raw) return null;
    const ends = Number(raw);
    if (!Number.isFinite(ends) || ends <= Date.now()) return null;
    return ends;
  } catch {
    return null;
  }
}

export function formatResendCooldown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** Client-side 1-minute gate after a resend request (persists for the browser tab). */
export function useResendCooldown(storageKey: string, durationMs = DEFAULT_MS) {
  const [remainingSec, setRemainingSec] = useState(0);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const sync = () => {
      const ends = readEndsAt(storageKey);
      const next = ends ? Math.max(0, Math.ceil((ends - Date.now()) / 1000)) : 0;
      setRemainingSec((prev) => (prev === next ? prev : next));
      return next > 0;
    };

    const kick = window.setTimeout(() => {
      sync();
    }, 0);
    const id = window.setInterval(() => {
      if (!sync()) window.clearInterval(id);
    }, 250);

    return () => {
      window.clearTimeout(kick);
      window.clearInterval(id);
    };
  }, [storageKey, revision]);

  const start = useCallback(() => {
    const end = Date.now() + durationMs;
    try {
      sessionStorage.setItem(storageKey, String(end));
    } catch {
      // ignore
    }
    setRemainingSec(Math.ceil(durationMs / 1000));
    setRevision((n) => n + 1);
  }, [durationMs, storageKey]);

  return {
    active: remainingSec > 0,
    remainingSec,
    start,
    timeLabel: formatResendCooldown(remainingSec),
  };
}
