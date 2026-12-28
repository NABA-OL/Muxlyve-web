/*
 * Propiedad de BlacKraken Solutions <blackraken.com>
 * Desarrollado por: NABAOL
 * Fecha de creación: 2026-08-13
 *  * Correo: nabaol.dev@gmail.com
 * Copyright (c) 2026 BlacKraken Solutions. Todos los derechos reservados.
 */

import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { routing } from "./src/i18n/routing";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const RENAMED_ARTICLE_SLUGS: Array<[string, string]> = [
  ["grabador-de-clips", "grabador-clips"],
  ["perfiles-de-destinos", "perfiles-destinos"],
  ["resumen-del-stream", "resumen-stream"],
  ["bandeja-del-sistema", "bandeja-sistema"],
  ["acerca-de-muxlyve", "acerca-muxlyve"],
];

const { locales, defaultLocale } = routing;
const LOCALE_PREFIXES = [
  "",
  ...locales.filter((locale) => locale !== defaultLocale).map((locale) => `/${locale}`),
];

// Las URLs sin prefijo son el idioma por defecto. Estas reglas se resuelven en la
// CDN, sin invocar middleware en cada visita.
const UNPREFIXED_PATH = `/:path((?!(?:${[...locales, "api", "admin", "_next", "_vercel"].join("|")})(?:/|$))[^.]*)`;
// las imágenes de metadata se publican con prefijo explícito (/es/opengraph-image)
const PREFIXED_DEFAULT_PATH = `/${defaultLocale}/:path((?!(?:opengraph|twitter)-image$).*)`;

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
    allowedDevOrigins: ["192.168.*.*", "http://localhost:3000", "nabaol-server", "localhost", 'nabaol-server'],

  redirects: async () => [
    ...RENAMED_ARTICLE_SLUGS.flatMap(([from, to]) =>
      LOCALE_PREFIXES.map((prefix) => ({
        source: `${prefix}/ayuda/${from}`,
        destination: `${prefix}/ayuda/${to}`,
        permanent: true,
      })),
    ),
    { source: `/${defaultLocale}`, destination: "/", permanent: false },
    { source: PREFIXED_DEFAULT_PATH, destination: "/:path", permanent: false },
  ],
  // afterFiles: las páginas fijas (/about, /admin, public/) ganan antes que [locale]
  rewrites: async () => ({
    beforeFiles: [],
    afterFiles: [
      { source: "/", destination: `/${defaultLocale}` },
      { source: UNPREFIXED_PATH, destination: `/${defaultLocale}/:path` },
    ],
    fallback: [],
  }),
  headers: async () => [
    { source: "/(.*)", headers: securityHeaders },
    // el panel de la demo va embebido en <iframe> dentro de /demo (mismo
    // origen) — DENY global lo bloquearía por completo
    {
      source: "/demo/:path*",
      headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }],
    },
  ],
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
