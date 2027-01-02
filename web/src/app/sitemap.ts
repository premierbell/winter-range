import type { MetadataRoute } from "next";
import { ASKS } from "@/lib/asks";
import { CATALOG } from "@/lib/cars";
import { REGIONS } from "@/lib/regions";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/car`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/region`, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/trip`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/ask`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/about`, changeFrequency: "monthly", priority: 0.5 },
    ...ASKS.map((a) => ({ url: `${SITE_URL}/ask/${a.slug}`, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...CATALOG.cars.map((c) => ({ url: `${SITE_URL}/car/${c.key}`, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...REGIONS.map((r) => ({ url: `${SITE_URL}/region/${r.code}`, changeFrequency: "daily" as const, priority: 0.7 })),
  ];
}
