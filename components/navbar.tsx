"use client";

import { useState } from "react";
import Link from "next/link";
import { signOut, useSession } from "next-auth/react";
import { ArrowRight, LogOut, Menu, ShieldCheck, X } from "lucide-react";
import { Logo } from "@/components/logo";
import { ModeToggle } from "@/components/mode-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getRoleHome, ROLE_LABELS } from "@/lib/rbac";

export default function Nav() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { data: session, status } = useSession();
  const isAuthenticated = status === "authenticated" && Boolean(session?.user);
  const dashboardHref = getRoleHome(session?.user?.role);

  return (
    <nav className="sticky top-0 z-30 w-full border-b border-dashed bg-background/85 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-wrap items-center justify-between gap-4 py-3 lg:py-4">
          <div className="flex w-full items-center justify-between lg:w-auto">
            <Link href="/" aria-label="ProjectHub Home" className="flex items-center gap-2">
              <Logo />
            </Link>

            <button
              type="button"
              aria-label="Toggle menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
              className="relative z-20 -mr-2 block cursor-pointer p-2 lg:hidden"
            >
              {menuOpen ? <X className="size-6" /> : <Menu className="size-6" />}
            </button>
          </div>

          <div
            className={`${
              menuOpen ? "flex" : "hidden"
            } w-full flex-col gap-4 rounded-2xl border bg-background p-4 shadow-lg lg:flex lg:w-auto lg:flex-row lg:items-center lg:gap-6 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none`}
          >
            <div className="flex flex-col gap-3 text-sm lg:flex-row lg:items-center lg:gap-6">
              <Link
                href="/#features"
                className="text-muted-foreground hover:text-foreground transition-colors"
                onClick={() => setMenuOpen(false)}
              >
                Features
              </Link>
              {isAuthenticated ? (
                <>
                  <Link
                    href={dashboardHref}
                    className="font-medium text-foreground hover:text-primary transition-colors flex items-center gap-1.5"
                    onClick={() => setMenuOpen(false)}
                  >
                    <ShieldCheck className="size-4 text-primary" />
                    Dashboard
                  </Link>
                  {session?.user?.role && (
                    <Badge variant="secondary" className="w-fit">
                      {ROLE_LABELS[session.user.role]}
                    </Badge>
                  )}
                </>
              ) : (
                <>
                  <Link
                    href="/sign-in"
                    className="text-muted-foreground hover:text-foreground transition-colors"
                    onClick={() => setMenuOpen(false)}
                  >
                    Sign In
                  </Link>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm" className="justify-start px-0 lg:px-3">
                        Register
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem asChild>
                        <Link href="/sign-up?tab=student">Student (Group / Individual)</Link>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem asChild>
                        <Link href="/sign-up?tab=staff&role=FACULTY">Faculty / Mentor Access</Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/sign-up?tab=staff&role=PRINCIPAL">Principal Access</Link>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </>
              )}
            </div>

            <div className="flex items-center gap-3 lg:border-l lg:pl-5">
              <ModeToggle />
              {isAuthenticated ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => signOut({ callbackUrl: "/" })}
                >
                  <LogOut className="mr-1.5 size-4" />
                  Sign Out
                </Button>
              ) : (
                <Button size="sm" asChild>
                  <Link href="/sign-in">
                    Launch Workspace
                    <ArrowRight className="ml-1.5 size-4" />
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
}
