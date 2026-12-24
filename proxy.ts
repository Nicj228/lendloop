import { clerkMiddleware } from "@clerk/nextjs/server";

// Attaches the Clerk session to each request. Access rules live elsewhere: signed-in
// pages are gated in app/(app)/layout.tsx, and data access in the Convex functions.
export default clerkMiddleware();

export const config = {
  // Everything except Next.js internals and static files.
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
  ],
};
