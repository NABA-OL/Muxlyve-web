/*
 * Propiedad de BlacKraken Solutions <blackraken.com>
 * Desarrollado por: NABAOL
 * Fecha de creación: 2026-08-13
 *  * Correo: nabaol.dev@gmail.com
 * Copyright (c) 2026 BlacKraken Solutions. Todos los derechos reservados.
 */

import { NextRequest, NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { preferredType, appendVaryAccept } from "@/lib/markdown-negotiation";
import {
  buildHomeMarkdown,
  buildAboutMarkdown,
  buildContactMarkdown,
  buildPrivacyMarkdown,
} from "@/lib/page-markdown";

// Rutas raíz que también se pueden servir como text/markdown vía negociado de
// Accept (acceptmarkdown.com/recipes/nextjs). El middleware arma y devuelve el
// markdown directo (sin rewrite a una route aparte): un NextResponse.rewrite()
// desde middleware hacia un Route Handler se resuelve 404 en Next 16 +
// Turbopack dev. El idioma de las URLs se resuelve en next.config.ts.
const MARKDOWN_BUILDERS: Record<string, () => string> = {
  "/": buildHomeMarkdown,
  "/about": buildAboutMarkdown,
  "/contact": buildContactMarkdown,
  "/privacy": buildPrivacyMarkdown,
};

function markdownResponse(build: () => string): NextResponse {
  const res = new NextResponse(build(), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=86400",
    },
  });
  appendVaryAccept(res.headers);
  return res;
}

function notAcceptable(): NextResponse {
  return new NextResponse(
    "Not Acceptable\n\nAvailable: text/html, text/markdown\n",
    {
      status: 406,
      headers: { "Content-Type": "text/plain; charset=utf-8", Vary: "Accept" },
    },
  );
}

function contentMiddleware(req: NextRequest): NextResponse {
  const { pathname } = req.nextUrl;

  // URL explícita en .md (la que referenciaría un <link rel="alternate">):
  // siempre markdown, sin importar el Accept header.
  if (pathname.endsWith(".md")) {
    const bare = pathname.slice(0, -3) || "/";
    const build = MARKDOWN_BUILDERS[bare];
    if (build) return markdownResponse(build);
    return new NextResponse("Not found", { status: 404 });
  }

  const build = MARKDOWN_BUILDERS[pathname];
  if (!build) return NextResponse.next();

  const accept = req.headers.get("accept");
  const chosen = preferredType(accept, ["text/html", "text/markdown"]);

  if (chosen === "text/markdown") return markdownResponse(build);
  if (chosen === null && accept) return notAcceptable();

  const res = NextResponse.next();
  appendVaryAccept(res.headers);
  return res;
}

async function adminMiddleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/admin/login") return NextResponse.next();

  const session = req.cookies.get("admin_session")?.value;
  if (!session) {
    return NextResponse.redirect(new URL("/admin/login", req.url));
  }

  const dbUrl = process.env.DATABASE_URL;
  if (dbUrl) {
    try {
      const sql = neon(dbUrl);
      const rows = await sql`
        SELECT value FROM settings WHERE key = 'admin_session_token' LIMIT 1
      `;
      const valid = (rows[0] as { value: string } | undefined)?.value;
      if (valid && session === valid) return NextResponse.next();
      return NextResponse.redirect(new URL("/admin/login", req.url));
    } catch {
      // DB unavailable — fall through to env fallback
    }
  }

  // Fallback for local dev without DB
  const envToken = process.env.ADMIN_TOKEN;
  if (!envToken || session !== envToken) {
    return NextResponse.redirect(new URL("/admin/login", req.url));
  }
  return NextResponse.next();
}

export async function middleware(req: NextRequest) {
  if (req.nextUrl.pathname.startsWith("/admin")) {
    return adminMiddleware(req);
  }
  return contentMiddleware(req);
}

// Solo corre donde hace falta: admin, URLs .md y peticiones que piden markdown o
// no aceptan HTML. El resto de visitas no invoca middleware.
// Next analiza este objeto en el build: tienen que ser literales.
export const config = {
  matcher: [
    "/admin/:path*",
    "/.md",
    "/about.md",
    "/contact.md",
    "/privacy.md",
    { source: "/", has: [{ type: "header", key: "accept", value: ".*text/markdown.*" }] },
    { source: "/about", has: [{ type: "header", key: "accept", value: ".*text/markdown.*" }] },
    { source: "/contact", has: [{ type: "header", key: "accept", value: ".*text/markdown.*" }] },
    { source: "/privacy", has: [{ type: "header", key: "accept", value: ".*text/markdown.*" }] },
    { source: "/", has: [{ type: "header", key: "accept", value: "(?!.*(text/html|\\*/\\*)).*" }] },
    { source: "/about", has: [{ type: "header", key: "accept", value: "(?!.*(text/html|\\*/\\*)).*" }] },
    { source: "/contact", has: [{ type: "header", key: "accept", value: "(?!.*(text/html|\\*/\\*)).*" }] },
    { source: "/privacy", has: [{ type: "header", key: "accept", value: "(?!.*(text/html|\\*/\\*)).*" }] },
  ],
};
