import { redirect } from "next/navigation";
import { Building2, Mail, ShieldCheck, UserCheck, Users } from "lucide-react";
import { auth } from "@/auth";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ROLE_LABELS } from "@/lib/rbac";

export default async function SettingsPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/sign-in");
  }

  const { user } = session;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Account & RBAC Profile</h1>
        <p className="text-sm text-muted-foreground">
          Managed by NextAuth v5 and verified against FastAPI + PostgreSQL.
        </p>
      </div>

      <Card className="shadow-xs">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <UserCheck className="size-5 text-primary" />
            {user.name}
          </CardTitle>
          <CardDescription>Authenticated session claims and role assignment</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border p-3.5 space-y-1">
            <div className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Mail className="size-3.5" />
              Email Address
            </div>
            <div className="text-sm font-medium">{user.email}</div>
          </div>

          <div className="rounded-lg border p-3.5 space-y-1">
            <div className="text-xs text-muted-foreground flex items-center gap-1.5">
              <ShieldCheck className="size-3.5" />
              Assigned Role
            </div>
            <div className="flex items-center gap-2">
              <Badge>{ROLE_LABELS[user.role]}</Badge>
              <Badge variant="outline">{user.status}</Badge>
            </div>
          </div>

          <div className="rounded-lg border p-3.5 space-y-1">
            <div className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Building2 className="size-3.5" />
              Department
            </div>
            <div className="text-sm font-medium">{user.department || "Not specified"}</div>
          </div>

          <div className="rounded-lg border p-3.5 space-y-1">
            <div className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Users className="size-3.5" />
              Project Group
            </div>
            <div className="text-sm font-medium">
              {user.groupName || (user.role === "STUDENT" ? "No group assigned yet" : "N/A")}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
