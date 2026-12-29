import { clerkMiddleware } from "@clerk/nextjs/server";

// Next.js 16 calls middleware "proxy". This only sets up Clerk's request context; each member page
// checks who is signed in itself (see src/lib/members.ts), so public pages stay static.
export default clerkMiddleware();

export const config = {
  matcher: ["/((?!_next|.*\\..*).*)", "/(api|trpc)(.*)"],
};
