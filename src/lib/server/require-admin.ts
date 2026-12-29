import "server-only";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { getCurrentUser } from "./auth";

/**
 * Call this in every admin page, not only the layout: Next.js does not run a layout again
 * when someone moves between its pages. To others, the admin pages do not exist.
 */
export const requireAdmin = cache(async () => {
  const user = await getCurrentUser(await headers());
  if (!user) redirect("/sign-in");
  if (!user.isAdmin) notFound();
  return user;
});
