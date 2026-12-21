import type { MetadataRoute } from "next";
import { absoluteUrl, routes, type PageKey } from "@/config/site";

export const dynamic = "force-static";

const pages: { key: PageKey; priority: number; changeFrequency: "weekly" | "monthly" | "yearly"; lastModified: string }[] = [
  { key: "home", priority: 1, changeFrequency: "weekly", lastModified: "2026-12-16" },
  { key: "print", priority: 0.7, changeFrequency: "monthly", lastModified: "2026-12-16" },
  { key: "privacy", priority: 0.3, changeFrequency: "yearly", lastModified: "2026-12-16" },
  { key: "terms", priority: 0.3, changeFrequency: "yearly", lastModified: "2026-12-16" },
];

export default function sitemap(): MetadataRoute.Sitemap {
  return pages.flatMap(({ key, priority, changeFrequency, lastModified }) =>
    (["ka", "en"] as const).map((lang) => ({
      url: absoluteUrl(routes[lang][key]),
      lastModified,
      changeFrequency,
      priority: lang === "ka" ? priority : Math.round(priority * 9) / 10,
      alternates: {
        languages: {
          ka: absoluteUrl(routes.ka[key]),
          en: absoluteUrl(routes.en[key]),
          "x-default": absoluteUrl(routes.ka[key]),
        },
      },
    })),
  );
}
