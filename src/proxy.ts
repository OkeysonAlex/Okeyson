import { type NextRequest, NextResponse } from "next/server";

// Convenience redirect only. Real access checks happen in requireAdmin() on the server.
export function proxy(request: NextRequest) {
  if (!request.cookies.has("so_session")) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/((?!login).*)"],
};
