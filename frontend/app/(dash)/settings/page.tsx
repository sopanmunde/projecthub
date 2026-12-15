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
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from "@/components/ui/item";
import { TypographyH3, TypographyMuted } from "@/components/ui/typography";
import { StudentAcademicProfileCard } from "@/components/dashboard/student-profile-card";
import { ROLE_LABELS } from "@/lib/rbac";

export default async function SettingsPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/sign-in");
  }

  const { user } = session;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <div className="space-y-1">
        <TypographyH3 className="text-2xl font-bold">
          Account &amp; RBAC Profile
        </TypographyH3>
        <TypographyMuted>
          Managed by NextAuth v5 and verified against FastAPI + PostgreSQL.
        </TypographyMuted>
      </div>

      <Card className="shadow-xs">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <UserCheck className="size-5 text-primary" />
            {user.name}
          </CardTitle>
          <CardDescription>
            Authenticated session claims and role assignment
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ItemGroup className="rounded-lg border">
            <Item>
              <ItemMedia variant="icon">
                <Mail />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>Email Address</ItemTitle>
                <ItemDescription>{user.email}</ItemDescription>
              </ItemContent>
            </Item>
            <ItemSeparator />
            <Item>
              <ItemMedia variant="icon">
                <ShieldCheck />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>Assigned Role &amp; Status</ItemTitle>
                <div className="flex items-center gap-2 pt-0.5">
                  <Badge>{ROLE_LABELS[user.role]}</Badge>
                  <Badge variant="outline">{user.status}</Badge>
                </div>
              </ItemContent>
            </Item>
            <ItemSeparator />
            <Item>
              <ItemMedia variant="icon">
                <Building2 />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>Department</ItemTitle>
                <ItemDescription>
                  {user.department || "Not specified"}
                </ItemDescription>
              </ItemContent>
            </Item>
            <ItemSeparator />
            <Item>
              <ItemMedia variant="icon">
                <Users />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>Project Group</ItemTitle>
                <ItemDescription>
                  {user.groupName ||
                    (user.role === "STUDENT"
                      ? "No group assigned yet"
                      : "N/A")}
                </ItemDescription>
              </ItemContent>
            </Item>
          </ItemGroup>
        </CardContent>
      </Card>

      {user.role === "STUDENT" && <StudentAcademicProfileCard />}
    </div>
  );
}
