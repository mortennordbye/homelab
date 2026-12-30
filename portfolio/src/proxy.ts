import { NextResponse, type NextRequest } from "next/server";

// Pages live under app/[lang]/. English is served without a prefix, so a
// request for /x is rewritten to /en/x; Norwegian keeps its /no/ prefix.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/no" || pathname.startsWith("/no/")) return;
  const url = request.nextUrl.clone();
  // /en/x is the internal path: one public URL per page, so send it home.
  if (pathname === "/en" || pathname.startsWith("/en/")) {
    url.pathname = pathname.slice(3) || "/";
    return NextResponse.redirect(url, 308);
  }
  url.pathname = `/en${pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Route handlers, Next internals and any path with a file extension
  // (robots.txt, sitemap.xml, the feed, public/ files) are not pages.
  matcher: [
    "/((?!_next/|\\.well-known/|api/v1|api/health|mcp|md/|opengraph-image|.*\\.[a-zA-Z0-9]+$).*)",
  ],
};
