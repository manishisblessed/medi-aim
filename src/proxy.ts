import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

const SESSION_COOKIE = "aim_session";
const STAFF_ROLES = [
  "SUPER_ADMIN",
  "ADMIN",
  "PRODUCT_MANAGER",
  "INVENTORY_MANAGER",
  "ORDER_MANAGER",
  "SUPPORT_EXECUTIVE",
];

async function readSession(req: NextRequest): Promise<{ sub: string; role: string } | null> {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token || !process.env.AUTH_SECRET) return null;
  try {
    const { payload } = await jwtVerify(
      token,
      new TextEncoder().encode(process.env.AUTH_SECRET),
      { algorithms: ["HS256"] }
    );
    if (!payload.sub || !payload.role) return null;
    return { sub: payload.sub, role: String(payload.role) };
  } catch {
    return null;
  }
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const session = await readSession(req);

  const loginUrl = new URL("/login", req.url);
  loginUrl.searchParams.set("next", pathname);

  // Admin area â€” staff only
  if (pathname.startsWith("/admin")) {
    if (!session) return NextResponse.redirect(loginUrl);
    if (!STAFF_ROLES.includes(session.role)) {
      return NextResponse.redirect(new URL("/", req.url));
    }
  }

  // Customer account & B2B dashboard â€” any authenticated user
  if (pathname.startsWith("/account") || pathname.startsWith("/b2b/dashboard")) {
    if (!session) return NextResponse.redirect(loginUrl);
  }

  // Already logged in? Keep auth pages out of the way
  if ((pathname === "/login" || pathname === "/register") && session) {
    const target = STAFF_ROLES.includes(session.role) ? "/admin" : "/account";
    return NextResponse.redirect(new URL(target, req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/account/:path*", "/b2b/dashboard/:path*", "/login", "/register"],
};

