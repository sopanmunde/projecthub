import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getRoleHome } from "@/lib/rbac";

export default async function DashboardIndexPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/sign-in");
  }
  redirect(getRoleHome(session.user.role));
}
