// Desarrollado por BlacKraken Solutions
import type { MetadataRoute } from "next";

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://muxlyve.com";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/admin/", "/api/"] },
      // indexadores de la IA de Meta: eran buena parte del tráfico. facebookexternalhit
      // (vistas previas al compartir) se mantiene permitido.
      { userAgent: ["meta-webindexer", "meta-externalagent"], disallow: "/" },
    ],
    sitemap: `${BASE}/sitemap.xml`,
  };
}
 