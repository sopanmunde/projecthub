"use client";

import Link from "next/link";
import { signOut, useSession } from "next-auth/react";
import { ArrowRight, GraduationCap, LogOut, Menu, ShieldCheck, Users } from "lucide-react";
import { Logo } from "@/components/logo";
import { ModeToggle } from "@/components/mode-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from "@/components/ui/navigation-menu";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { getRoleHome, ROLE_LABELS } from "@/lib/rbac";
import { cn } from "@/lib/utils";

export default function Nav() {
  const { data: session, status } = useSession();
  const isAuthenticated = status === "authenticated" && Boolean(session?.user);
  const dashboardHref = getRoleHome(session?.user?.role);

  return (
    <nav className="sticky top-0 z-30 h-16 w-full border-b border-white/10 bg-black/90 text-[#f5f2ec] backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between border-x border-white/10 px-6">
        <div className="flex w-full items-center justify-between gap-4">
          <Link href="/" aria-label="Prakalp Home" className="flex items-center gap-2">
            <Logo />
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden items-center gap-4 lg:flex">
            <NavigationMenu viewport={false}>
              <NavigationMenuList>
                <NavigationMenuItem>
                  <NavigationMenuLink asChild className={cn(navigationMenuTriggerStyle(), "bg-transparent text-white/75 hover:bg-white/10 hover:text-white")}>
                    <Link href="/#showcase">Disciplines</Link>
                  </NavigationMenuLink>
                </NavigationMenuItem>
                <NavigationMenuItem>
                  <NavigationMenuLink asChild className={cn(navigationMenuTriggerStyle(), "bg-transparent text-white/75 hover:bg-white/10 hover:text-white")}>
                    <Link href="/#workflow">Departments</Link>
                  </NavigationMenuLink>
                </NavigationMenuItem>
                <NavigationMenuItem>
                  <NavigationMenuLink asChild className={cn(navigationMenuTriggerStyle(), "bg-transparent text-white/75 hover:bg-white/10 hover:text-white")}>
                    <Link href="/#faq">FAQ</Link>
                  </NavigationMenuLink>
                </NavigationMenuItem>

                {isAuthenticated ? (
                  <NavigationMenuItem>
                    <NavigationMenuLink
                      asChild
                      className={cn(navigationMenuTriggerStyle(), "gap-1.5 font-medium")}
                    >
                      <Link href={dashboardHref}>
                        <ShieldCheck className="size-4 text-primary" />
                        Dashboard
                      </Link>
                    </NavigationMenuLink>
                  </NavigationMenuItem>
                ) : (
                  <>
                    <NavigationMenuItem>
                      <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
                        <Link href="/sign-in">Sign In</Link>
                      </NavigationMenuLink>
                    </NavigationMenuItem>

                    <NavigationMenuItem>
                      <NavigationMenuTrigger>Register</NavigationMenuTrigger>
                      <NavigationMenuContent>
                        <ul className="grid w-72 gap-1 p-1.5">
                          <li>
                            <NavigationMenuLink asChild>
                              <Link
                                href="/sign-up?tab=student"
                                className="flex flex-col gap-0.5 rounded-md p-2.5 hover:bg-accent"
                              >
                                <span className="flex items-center gap-1.5 text-sm font-medium">
                                  <Users className="size-3.5 text-primary" />
                                  Student (Group / Individual)
                                </span>
                                <span className="text-xs text-muted-foreground">
                                  Create or join a project team immediately
                                </span>
                              </Link>
                            </NavigationMenuLink>
                          </li>
                          <li>
                            <NavigationMenuLink asChild>
                              <Link
                                href="/sign-up?tab=staff&role=FACULTY"
                                className="flex flex-col gap-0.5 rounded-md p-2.5 hover:bg-accent"
                              >
                                <span className="flex items-center gap-1.5 text-sm font-medium">
                                  <GraduationCap className="size-3.5 text-primary" />
                                  Faculty / Mentor Access
                                </span>
                                <span className="text-xs text-muted-foreground">
                                  Request faculty review &amp; evaluation access
                                </span>
                              </Link>
                            </NavigationMenuLink>
                          </li>
                          <li>
                            <NavigationMenuLink asChild>
                              <Link
                                href="/sign-up?tab=staff&role=PRINCIPAL"
                                className="flex flex-col gap-0.5 rounded-md p-2.5 hover:bg-accent"
                              >
                                <span className="flex items-center gap-1.5 text-sm font-medium">
                                  <ShieldCheck className="size-3.5 text-primary" />
                                  Principal Access
                                </span>
                                <span className="text-xs text-muted-foreground">
                                  Institution-wide oversight &amp; publication
                                </span>
                              </Link>
                            </NavigationMenuLink>
                          </li>
                        </ul>
                      </NavigationMenuContent>
                    </NavigationMenuItem>
                  </>
                )}
              </NavigationMenuList>
            </NavigationMenu>

            <Separator orientation="vertical" className="h-5" />

            <div className="flex items-center gap-2.5">
              {isAuthenticated && session?.user?.role && (
                <Badge variant="secondary">{ROLE_LABELS[session.user.role]}</Badge>
              )}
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
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    asChild
                    className="border-white/15 bg-white/5 text-[#f5f2ec] transition-all duration-150 hover:scale-[1.03] hover:bg-white/15 active:scale-[0.98]"
                  >
                    <Link href="/sign-in">Login</Link>
                  </Button>
                  <Button
                    size="sm"
                    asChild
                    className="group bg-[#f5f2ec] text-[#000000] transition-all duration-150 hover:scale-[1.03] hover:bg-[#c3bdb2] active:scale-[0.98]"
                  >
                    <Link href="/appform">
                      Start Proposal
                      <ArrowRight className="ml-1.5 size-4 transition-transform duration-150 group-hover:translate-x-1" />
                    </Link>
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Mobile Drawer */}
          <div className="flex items-center gap-2 lg:hidden">
            <ModeToggle />
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Open navigation menu">
                  <Menu className="size-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-72">
                <SheetHeader>
                  <SheetTitle>
                    <Logo />
                  </SheetTitle>
                </SheetHeader>
                <div className="flex flex-col gap-2 px-4">
                  <SheetClose asChild>
                    <Button variant="ghost" className="justify-start" asChild>
                      <Link href="/#features">Features</Link>
                    </Button>
                  </SheetClose>

                  {isAuthenticated ? (
                    <>
                      <SheetClose asChild>
                        <Button variant="ghost" className="justify-start" asChild>
                          <Link href={dashboardHref}>
                            <ShieldCheck className="mr-2 size-4 text-primary" />
                            Dashboard
                          </Link>
                        </Button>
                      </SheetClose>
                      {session?.user?.role && (
                        <Badge variant="secondary" className="mx-3 w-fit">
                          {ROLE_LABELS[session.user.role]}
                        </Badge>
                      )}
                      <Separator className="my-2" />
                      <Button
                        variant="outline"
                        className="justify-start"
                        onClick={() => signOut({ callbackUrl: "/" })}
                      >
                        <LogOut className="mr-2 size-4" />
                        Sign Out
                      </Button>
                    </>
                  ) : (
                    <>
                      <SheetClose asChild>
                        <Button variant="ghost" className="justify-start" asChild>
                          <Link href="/sign-in">Sign In</Link>
                        </Button>
                      </SheetClose>
                      <Separator className="my-1" />
                      <p className="px-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Register
                      </p>
                      <SheetClose asChild>
                        <Button variant="ghost" className="justify-start" asChild>
                          <Link href="/sign-up?tab=student">Student (Group / Individual)</Link>
                        </Button>
                      </SheetClose>
                      <SheetClose asChild>
                        <Button variant="ghost" className="justify-start" asChild>
                          <Link href="/sign-up?tab=staff&role=FACULTY">Faculty / Mentor</Link>
                        </Button>
                      </SheetClose>
                      <SheetClose asChild>
                        <Button variant="ghost" className="justify-start" asChild>
                          <Link href="/sign-up?tab=staff&role=PRINCIPAL">Principal Access</Link>
                        </Button>
                      </SheetClose>
                      <Separator className="my-2" />
                      <SheetClose asChild>
                        <Button asChild>
                          <Link href="/sign-in">
                            Launch Workspace
                            <ArrowRight className="ml-1.5 size-4" />
                          </Link>
                        </Button>
                      </SheetClose>
                    </>
                  )}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>
    </nav>
  );
}
