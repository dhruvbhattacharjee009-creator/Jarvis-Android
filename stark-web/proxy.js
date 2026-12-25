import { auth } from "./lib/auth/server";

export default auth.middleware({
  loginUrl: "/sign-in",
  publicRoutes: ["/sign-in"]
});

export const config = {
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico|manifest.webmanifest|icon.svg).*)"]
};
