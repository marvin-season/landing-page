/*
 * For more info see
 * https://nextjs.org/docs/app/building-your-application/routing/internationalization
 * */

import { type NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { isBookkeepingPath, locales, sourceLocale } from "@/lib/i18n/locales";
import {
  getAuthorizationUrl,
  getProtectedPage,
  isPublicCreationHome,
} from "@/lib/page-auth";

const defaultPrefix = `/${sourceLocale}`;

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (isPublicCreationHome(pathname)) return NextResponse.next();
  const protectedPage = getProtectedPage(pathname);

  if (protectedPage) {
    const session = await auth();
    if (!session?.user?.id) {
      return withPrivateHeaders(
        NextResponse.redirect(
          new URL(getAuthorizationUrl(pathname), request.url),
        ),
        isPrivateProtectedPage(protectedPage.path),
      );
    }

    if (!protectedPage.locale) {
      return NextResponse.next();
    }

    return withPrivateHeaders(
      localize(request),
      isPrivateProtectedPage(protectedPage.path),
    );
  }

  const seoFiles = ["/manifest.json", "/robots.txt", "/sitemap.xml"];
  if (seoFiles.includes(pathname)) {
    return NextResponse.next();
  }

  return localize(request);
}

function isPrivateProtectedPage(path: string) {
  return path === "/resume" || path === "/admin" || path === "/gallery";
}

function withPrivateHeaders(response: NextResponse, enabled: boolean) {
  if (!enabled) return response;
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  return response;
}

function localize(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isBookkeepingPath(pathname)) {
    request.nextUrl.pathname = `/zh${pathname}`;
    return NextResponse.redirect(request.nextUrl, 308);
  }

  if (pathname === defaultPrefix || pathname.startsWith(`${defaultPrefix}/`)) {
    const unprefixed = pathname.slice(defaultPrefix.length) || "/";
    if (isBookkeepingPath(unprefixed)) return NextResponse.next();
    request.nextUrl.pathname = unprefixed;
    return NextResponse.redirect(request.nextUrl);
  }

  const pathnameHasLocale = locales.some(
    (locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`),
  );
  if (pathnameHasLocale) return NextResponse.next();

  request.nextUrl.pathname = `${defaultPrefix}${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(request.nextUrl);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - api/trpc (tRPC files)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - pdfjs (PDF.js worker, character maps, fonts, and Wasm)
     * - knowledge/examples (sample documents)
     * - bbq-pwa (BBQ installation manifests and icons)
     * - saltline-fable-5.2 (standalone HTML page)
     * - favicon.ico (favicon file)
     * - manifest.json, robots.txt, sitemap.xml (SEO files)
     * - media - .svg, .png, .jpg, .jpeg, .gif, .webp, .avif, .mp4, .webm, .mov, .m4v, .ogv
     * Agent is included so the session gate can run. Auth lives under [lang]
     * and is not a protected page, so the gate does not redirect it.
     */
    "/((?!saltline-fable-5\\.2(?:/|$)|bbq-pwa(?:/|$)|knowledge/examples(?:/|$)|pdfjs(?:/|$)|_next/static|api|_next/image|favicon.ico|manifest\\.json|robots\\.txt|sitemap\\.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|mp4|webm|mov|m4v|ogv|md)$).*)",
  ],
};
