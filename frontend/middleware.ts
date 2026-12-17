import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { canAccessRoute, getRoleHome } from "@/lib/rbac";

const PROTECTED_PREFIXES = ["/dashboard", "/appform", "/profile", "/settings", "/unauthorized"];
const AUTH_ROUTES = ["/sign-in", "/sign-up"];

export default auth((req) => {
  const { pathname, search } = req.nextUrl;
  const session = req.auth;
  const isAuthenticated = Boolean(session?.user && session.accessToken);

  const isAuthPage = AUTH_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
  if (isAuthPage && isAuthenticated) {
    return NextResponse.redirect(new URL(getRoleHome(session?.user?.role), req.url));
  }

  const sessionRoles = session?.user?.roles ?? (session?.user?.role ? [session.user.role] : []);

  const isProtected = PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  if (!isProtected) return NextResponse.next();

  if (!isAuthenticated || !session?.user) {
    const signInUrl = new URL("/sign-in", req.url);
    signInUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
    return NextResponse.redirect(signInUrl);
  }

  if (pathname === "/dashboard" || pathname === "/dashboard/") {
    return NextResponse.redirect(new URL(getRoleHome(session.user.role), req.url));
  }

  if (!canAccessRoute(sessionRoles, pathname)) {
    return NextResponse.redirect(new URL("/unauthorized", req.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
