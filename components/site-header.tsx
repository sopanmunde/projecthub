"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { PlusCircle, ShieldCheck } from "lucide-react";
import { ModeToggle } from "@/components/mode-toggle";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { getRoleHome, ROLE_LABELS } from "@/lib/rbac";

const ROUTE_TITLES: Record<string, string> = {
  "/dashboard/admin": "Admin Control Center",
  "/dashboard/principal": "Principal Institution Overview",
  "/dashboard/mentor": "Faculty / Mentor Review Queue",
  "/dashboard/student": "Student Group Workspace",
  "/appform": "Project Idea & Group Submission",
  "/settings": "Account & Security Settings",
};

export function SiteHeader() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const role = session?.user?.role;
  const pageTitle = ROUTE_TITLES[pathname] ?? "Workspace";

  return (
    <header className="sticky top-0 z-20 flex h-(--header-height) shrink-0 items-center gap-2 border-b bg-background/85 backdrop-blur-md transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)">
      <div className="flex w-full items-center gap-2 px-4 lg:px-6">
        <SidebarTrigger className="-ml-1" />
        <Separator
          orientation="vertical"
          className="mx-1 data-[orientation=vertical]:h-4"
        />
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem className="hidden md:block">
              <BreadcrumbLink asChild>
                <Link href={getRoleHome(role)}>ProjectHub</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator className="hidden md:block" />
            <BreadcrumbItem>
              <BreadcrumbPage className="font-medium">{pageTitle}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="ml-auto flex items-center gap-2">
          {role && (
            <Badge variant="secondary" className="hidden sm:inline-flex items-center gap-1">
              <ShieldCheck className="size-3.5 text-primary" />
              {ROLE_LABELS[role]}
            </Badge>
          )}
          {role === "STUDENT" && pathname !== "/appform" && (
            <Button size="sm" asChild className="hidden sm:inline-flex">
              <Link href="/appform">
                <PlusCircle className="mr-1.5 size-4" />
                Submit Idea
              </Link>
            </Button>
          )}
          <ModeToggle />
        </div>
      </div>
    </header>
  );
}
