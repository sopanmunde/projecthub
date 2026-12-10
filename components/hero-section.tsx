import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function HeroSection() {
  return (
    <main>
      <section className="overflow-hidden bg-white dark:bg-transparent">
        <div className="relative mx-auto max-w-5xl px-6 py-20 lg:py-24">
          <div className="relative z-10 mx-auto max-w-2xl text-center">
            <Badge variant="outline" className="mb-4 px-3 py-1 text-xs">
              <ShieldCheck className="mr-1.5 size-3.5 text-primary" />
              Role-Governed Academic Project Platform
            </Badge>
            <h1 className="text-balance text-4xl font-semibold md:text-5xl lg:text-6xl">
              Manage Academic Projects with RBAC Precision
            </h1>
            <p className="mx-auto my-6 max-w-2xl text-lg text-muted-foreground">
              Built with Next.js, NextAuth RBAC, FastAPI, PostgreSQL, and Gemini AI abstract
              review for Admins, Principals, Faculty Mentors, and Student Groups.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button asChild size="lg">
                <Link href="/dashboard">
                  Open Workspace
                  <ArrowRight className="ml-2 size-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/sign-up">Register Student Group</Link>
              </Button>
            </div>
          </div>
        </div>

        <div className="mx-auto -mt-8 max-w-7xl">
          <div className="perspective-distant -mr-16 pl-16 lg:-mr-56 lg:pl-56">
            <div className="[transform:rotateX(20deg);]">
              <div className="lg:h-176 relative skew-x-[.36rad]">
                <div
                  aria-hidden
                  className="bg-linear-to-b from-background to-background z-1 absolute -inset-16 via-transparent sm:-inset-32"
                />
                <div
                  aria-hidden
                  className="bg-linear-to-r from-background to-background z-1 absolute -inset-16 bg-white/50 via-transparent sm:-inset-32 dark:bg-transparent"
                />
                <div
                  aria-hidden
                  className="absolute -inset-16 bg-[linear-gradient(to_right,var(--color-border)_1px,transparent_1px),linear-gradient(to_bottom,var(--color-border)_1px,transparent_1px)] bg-[size:24px_24px] [--color-border:var(--color-zinc-400)] sm:-inset-32 dark:[--color-border:color-mix(in_oklab,var(--color-white)_20%,transparent)]"
                />
                <div
                  aria-hidden
                  className="from-background z-11 absolute inset-0 bg-gradient-to-l"
                />
                <div
                  aria-hidden
                  className="z-2 absolute inset-0 size-full items-center px-5 py-24 [background:radial-gradient(125%_125%_at_50%_10%,transparent_40%,var(--color-background)_100%)]"
                />

                <Image
                  className="rounded-(--radius) z-1 relative border dark:hidden"
                  src="/demo.png"
                  alt="ProjectHub dashboard preview"
                  width={2880}
                  height={2074}
                />
                <Image
                  className="rounded-(--radius) z-1 relative hidden border dark:block"
                  src="/demo-dark.png"
                  alt="ProjectHub dark mode dashboard preview"
                  width={2880}
                  height={2074}
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
