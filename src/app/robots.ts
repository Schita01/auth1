import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/config/site";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/account/",
        "/en/account/",
        "/payment/",
        "/en/payment/",
        "/verify-email/",
        "/en/verify-email/",
        "/reset-password/",
        "/en/reset-password/",
        "/change-password/",
        "/en/change-password/",
        "/invite/",
        "/en/invite/",
      ],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
