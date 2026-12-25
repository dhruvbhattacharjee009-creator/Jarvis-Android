import { NextResponse } from "next/server";

// Personal single-operator workspace: the web app has no sign-in gate.
export default function proxy() {
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico|manifest.webmanifest|icon.svg).*)"]
};
