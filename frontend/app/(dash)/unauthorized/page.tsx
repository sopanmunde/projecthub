import Link from "next/link";
import { ShieldX } from "lucide-react";
import { auth } from "@/auth";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getRoleHome, ROLE_LABELS } from "@/lib/rbac";

export default async function UnauthorizedPage() {
  const session = await auth();
  const home = getRoleHome(session?.user?.role);

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg items-center justify-center">
      <Card className="w-full text-center shadow-sm">
        <CardHeader>
          <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <ShieldX className="size-6" />
          </div>
          <CardTitle className="text-xl">Access Restricted by RBAC</CardTitle>
          <CardDescription>
            {session?.user?.role
              ? `Your current role (${ROLE_LABELS[session.user.role]}) does not permit access to this route.`
              : "You do not have permission to view this page."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link href={home}>Return to Your Workspace</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
