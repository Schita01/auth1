import type { Metadata } from "next";
import { site, type Lang } from "@/config/site";
import { accountCopy } from "@/content/account";
import { siteIcons } from "@/lib/seo";

export function accountMetadata(lang: Lang, title: string): Metadata {
  return {
    metadataBase: new URL(site.url),
    title: `${title} | Khidi`,
    description: accountCopy[lang].accountTitle,
    robots: { index: false, follow: false },
    icons: siteIcons,
    manifest: "/manifest.webmanifest",
  };
}
