import type { Metadata } from "next";
import type { Lang } from "@/config/site";
import { accountCopy } from "@/content/account";

export function accountMetadata(lang: Lang, title: string): Metadata {
  return {
    title: `${title} | Khidi`,
    description: accountCopy[lang].accountTitle,
    robots: { index: false, follow: false },
  };
}
