"use client";

import { useEffect, useState } from "react";

export function CurrentYear({ fallback }: { fallback: number }) {
  const [year, setYear] = useState(fallback);

  useEffect(() => {
    const current = new Date().getFullYear();
    if (current !== fallback) {
      const id = window.setTimeout(() => setYear(current), 0);
      return () => window.clearTimeout(id);
    }
  }, [fallback]);

  return <>{year}</>;
}
