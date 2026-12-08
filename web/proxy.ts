import { NextResponse, type NextRequest } from "next/server";

const protectedPrefixes = ["/dashboard", "/tickets", "/knowledge", "/profile", "/notifications", "/ratings", "/support", "/head", "/admin"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProtected = protectedPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  if (!isProtected) return NextResponse.next();

  // Cookie HttpOnly tidak dapat dibaca JavaScript di browser, tetapi proxy
  // dapat memblokir halaman sebelum Next.js merender dashboard atau fitur lain.
  const hasSession = request.cookies.has("jsn_access_token") || request.cookies.has("jsn_refresh_token");
  if (hasSession) return NextResponse.next();

  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/login";
  loginUrl.searchParams.set("next", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
