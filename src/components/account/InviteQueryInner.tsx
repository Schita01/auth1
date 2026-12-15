"use client";

import { useSearchParams } from "next/navigation";
import type { Lang } from "@/config/site";
import { InvitePanel } from "./Forms";

export function InviteQueryInner({ lang }: { lang: Lang }) {
  const token = useSearchParams().get("token") ?? "";
  return <InvitePanel lang={lang} token={token} />;
}
