import type { Metadata, Viewport } from "next";
import { absoluteUrl, routes, site, type Lang, type PageKey } from "@/config/site";
import { getDict } from "@/content";

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6efe6" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1f54" },
  ],
  colorScheme: "light",
};

export const siteIcons: Metadata["icons"] = {
  icon: [
    { url: "/favicon.ico", sizes: "any" },
    { url: "/favicon-light.png", type: "image/png" },
    { url: "/favicon-light.png", type: "image/png", media: "(prefers-color-scheme: light)" },
    { url: "/favicon-dark.png", type: "image/png", media: "(prefers-color-scheme: dark)" },
    { url: "/icon-light.png", type: "image/png", media: "(prefers-color-scheme: light)" },
    { url: "/icon-dark.png", type: "image/png", media: "(prefers-color-scheme: dark)" },
  ],
  apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
};

export function pageMetadata(lang: Lang, page: PageKey): Metadata {
  const t = getDict(lang);
  const other: Lang = lang === "ka" ? "en" : "ka";
  const text = {
    home: { title: t.meta.homeTitle, description: t.meta.homeDescription },
    print: { title: `${t.meta.printTitle} | ${site.name}`, description: t.meta.printDescription },
    privacy: { title: `${t.meta.privacyTitle} | ${site.name}`, description: t.meta.privacyDescription },
    terms: { title: `${t.meta.termsTitle} | ${site.name}`, description: t.meta.termsDescription },
  }[page];
  const url = absoluteUrl(routes[lang][page]);

  return {
    metadataBase: new URL(site.url),
    title: text.title,
    description: text.description,
    keywords: page === "home" ? t.meta.keywords : undefined,
    applicationName: site.name,
    authors: [{ name: "Alika Beriashvili" }, { name: "Shako Chitashvili" }],
    creator: "Alika Beriashvili, Shako Chitashvili",
    alternates: {
      canonical: url,
      languages: {
        ka: absoluteUrl(routes.ka[page]),
        en: absoluteUrl(routes.en[page]),
        "x-default": absoluteUrl(routes.ka[page]),
      },
    },
    openGraph: {
      type: "website",
      siteName: site.name,
      url,
      title: text.title,
      description: text.description,
      locale: t.ogLocale,
      alternateLocale: getDict(other).ogLocale,
      images: [{ url: "/og.png", width: 1200, height: 630, alt: text.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: text.title,
      description: text.description,
      images: ["/og.png"],
    },
    robots: { index: true, follow: true, "max-image-preview": "large" },
    icons: siteIcons,
    manifest: "/manifest.webmanifest",
    formatDetection: { telephone: false },
  };
}

export function homeJsonLd(lang: Lang) {
  const t = getDict(lang);
  const home = absoluteUrl(routes[lang].home);
  const makers = [
    {
      "@type": "Person",
      "@id": `${site.url}/#alika`,
      name: "Alika Beriashvili",
      alternateName: "ალიკა ბერიაშვილი",
      email: site.email,
      url: site.url,
    },
    {
      "@type": "Person",
      "@id": `${site.url}/#shako`,
      name: "Shako Chitashvili",
      alternateName: "შაკო ჭიტაშვილი",
      email: site.email,
      url: site.url,
    },
  ];
  const makerRefs = makers.map((m) => ({ "@id": m["@id"] }));

  const app: Record<string, unknown> = {
    "@type": "SoftwareApplication",
    "@id": `${home}#app`,
    name: site.name,
    alternateName: ["ხიდი", "Khidi AAC"],
    disambiguatingDescription: "Georgian-language AAC (augmentative and alternative communication) app with Georgian text-to-speech for autistic and non-verbal people. Not the KHIDI nightclub in Tbilisi.",
    description: t.meta.homeDescription,
    applicationCategory: "CommunicationApplication",
    operatingSystem: "Android, Web",
    inLanguage: "ka",
    url: home,
    image: absoluteUrl("/og.png"),
    author: makerRefs,
    publisher: { "@id": `${site.url}/#alika` },
    audience: { "@type": "Audience", audienceType: lang === "ka" ? "აუტიზმის მქონე ადამიანები, ოჯახები, მასწავლებლები" : "Autistic people, families, teachers and therapists" },
    featureList: t.meta.appFeatures.join(", "),
  };
  if (site.price !== null) {
    app.offers = { "@type": "Offer", price: site.price, priceCurrency: "USD" };
  }

  const graph: Record<string, unknown>[] = [
    ...makers,
    { "@type": "WebSite", "@id": `${site.url}/#website`, url: site.url, name: site.name, alternateName: ["ხიდი", "Khidi AAC"], inLanguage: ["ka", "en"], publisher: { "@id": `${site.url}/#alika` } },
    {
      "@type": "WebPage",
      "@id": `${home}#webpage`,
      url: home,
      name: t.meta.homeTitle,
      description: t.meta.homeDescription,
      inLanguage: lang,
      isPartOf: { "@id": `${site.url}/#website` },
      about: { "@id": `${home}#app` },
      author: makerRefs,
    },
    app,
  ];

  if (site.youtubeId) {
    graph.push({
      "@type": "VideoObject",
      "@id": `${home}#video`,
      name: t.video.title,
      description: t.video.lead,
      thumbnailUrl: `https://i.ytimg.com/vi/${site.youtubeId}/hqdefault.jpg`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${site.youtubeId}`,
      inLanguage: lang,
    });
  }

  return { "@context": "https://schema.org", "@graph": graph };
}

export function breadcrumbJsonLd(lang: Lang, page: Exclude<PageKey, "home">) {
  const t = getDict(lang);
  const url = absoluteUrl(routes[lang][page]);
  const text = {
    print: { name: t.print.title, description: t.meta.printDescription },
    privacy: { name: t.privacy.title, description: t.meta.privacyDescription },
    terms: { name: t.terms.title, description: t.meta.termsDescription },
  }[page];
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: text.name,
        description: text.description,
        inLanguage: lang,
        isPartOf: { "@id": `${site.url}/#website` },
        breadcrumb: { "@id": `${url}#breadcrumb` },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: site.name, item: absoluteUrl(routes[lang].home) },
          { "@type": "ListItem", position: 2, name: text.name, item: url },
        ],
      },
    ],
  };
}