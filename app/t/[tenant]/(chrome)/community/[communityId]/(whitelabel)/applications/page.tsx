import { redirect } from "next/navigation";
import { PAGES } from "@/utilities/pages";

// /applications → /control-center
// Primary redirect handled by middleware. This is a fallback for direct access.
export default async function UserApplicationsPage() {
  redirect(PAGES.DASHBOARD);
}
