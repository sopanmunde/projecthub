import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AdmincnProfileView } from "@/components/dashboard/profile-view";

export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/sign-in");
  }

  const { user } = session;

  return (
    <AdmincnProfileView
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

