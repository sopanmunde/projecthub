import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AdmincnSettingsView } from "@/components/dashboard/settings-view";

export default async function SettingsPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/sign-in");
  }

  const { user } = session;

  return (
    <AdmincnSettingsView
      user={{
        id: user.id,
        name: user.name ?? "Prakalp User",
        email: user.email ?? "",
        role: user.role,
        roles: user.roles ?? [user.role],
        status: user.status ?? "ACTIVE",
        department: user.department,
        groupName: user.groupName,
      }}
    />
  );
}
