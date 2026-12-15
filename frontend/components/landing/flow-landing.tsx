"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  Building2,
  CalendarClock,
  CheckCircle2,
  FileCheck2,
  FileSpreadsheet,
  FolderKanban,
  GitBranch,
  GraduationCap,
  Lock,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const BRANCH_SAMPLES = [
  "CSE",
  "CE",
  "IT",
  "AI",
  "AIDS",
  "AIML",
  "CSBS",
  "ECE",
  "ENTC",
  "EE",
  "EEE",
  "ME",
  "MCT",
  "CIV",
  "CH",
  "BT",
  "AE",
  "AO",
];

const ROLE_CARDS = [
  {
    key: "student",
    title: "Student",
    badge: "Team & Proposals",
    summary:
      "Form cross-department teams (1–4 members), submit up to 3 ranked proposals with PDFs, set Private/Public visibility, and track approvals.",
    bullets: [
      "Cycle-locked membership across 28 departments",
      "48-hour editable window with live countdown",
      "Read-only Public proposal discovery & milestone tracking",
    ],
    href: "/sign-up",
    cta: "Register Group",
  },
  {
    key: "coordinator",
    title: "Coordinator",
    badge: "Allocation & Reviews",
    summary:
      "Verify group eligibility, inspect all 3 proposals & PDFs, select the final topic, and balance faculty guide allocation.",
    bullets: [
      "Equal-workload guide auto-suggestion (manual confirmation)",
      "Normalized duplicate title detection & override logging",
      "Review rounds, rubrics, and editing window management",
    ],
    href: "/dashboard/coordinator",
    cta: "Coordinator Workspace",
  },
  {
    key: "faculty",
    title: "Faculty Guide",
    badge: "Review & Evaluation",
    summary:
      "Access assigned project groups, review abstracts and PDFs, record student attendance, and submit rubric-based marks.",
    bullets: [
      "Recommend projects or request changes with feedback",
      "Per-student Present/Absent attendance per review round",
      "Meeting logs and milestone progress verification",
    ],
    href: "/dashboard/mentor",
    cta: "Faculty Workspace",
  },
  {
    key: "hod",
    title: "HOD",
    badge: "Department Approval",
    summary:
      "Oversee department-scoped groups, verify Faculty Guide recommendations, record final Approve/Reject decisions, and lock marks.",
    bullets: [
      "Mandatory reason enforcement on rejections & revisions",
      "Faculty confirmation required before final HOD approval",
      "Request Admin to publish verified student marks",
    ],
    href: "/dashboard/hod",
    cta: "HOD Console",
  },
  {
    key: "principal",
    title: "Principal",
    badge: "Institutional Analytics",
    summary:
      "Monitor institution-wide project progress, department comparisons, and faculty workload through read-only analytics and queries.",
    bullets: [
      "Live KPIs across all 28 branches and academic years",
      "Send remarks and information queries to Coordinators/Faculty",
      "Export CSV/PDF institutional reports with audit logging",
    ],
    href: "/dashboard/principal",
    cta: "Principal Overview",
  },
  {
    key: "admin",
    title: "Admin",
    badge: "ERP & Governance",
    summary:
      "Manage user accounts, multi-role assignments, 28 branches, ERP CSV imports with duplicate resolution, and marks visibility.",
    bullets: [
      "4-step ERP CSV import with non-name-only duplicate detection",
      "Configure Faculty max_groups capacity & system settings",
      "Full audit logs without academic approval interference",
    ],
    href: "/dashboard/admin",
    cta: "Admin Control",
  },
];

const FAQS = [
  {
    q: "Can students from different departments form a single project group?",
    a: "Yes. Prakalp supports cross-department teams of 1 to 4 members across all 28 registered engineering branches. Membership is locked per project cycle in PostgreSQL so a student cannot join two groups simultaneously.",
  },
  {
    q: "How are proposal PDFs and Private/Public visibility enforced?",
    a: "Every PDF is validated on the backend for file signature and configurable size (150 KB or 200 KB) and stored outside public static paths. Private proposals are strictly restricted to the group, assigned guide, Coordinator, HOD, and Principal read-only access.",
  },
  {
    q: "How does equal-workload Faculty Guide allocation work?",
    a: "Coordinators can run the Equal-Load Suggest tool, which evaluates each faculty member's active group count against their configured max_groups capacity and student preferences. Suggestions never finalize automatically—a Coordinator must confirm each assignment.",
  },
  {
    q: "When can students view their evaluation marks?",
    a: "Marks are hidden from students by default and enforced on the FastAPI backend. Once evaluations are finalized, the HOD submits a marks publication request and the Admin toggles student visibility.",
  },
];

export function FlowLanding() {
  return (
    <div className="min-h-screen bg-[repeating-linear-gradient(315deg,var(--border)_0,var(--border)_1px,transparent_0,transparent_50%)] bg-[length:12px_12px] bg-fixed">
      <div className="mx-auto w-full max-w-7xl border-x bg-background">
        {/* Hero */}
        <section id="home" className="border-b px-6 py-16 lg:px-12 lg:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="outline" className="mb-5 gap-1.5 px-3 py-1 text-xs font-medium">
              <Sparkles className="size-3.5 text-primary" />
              28 Engineering Branches · 6 RBAC Roles · PostgreSQL-Backed
            </Badge>
            <h1 className="text-balance text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">
              Supercharge Academic Project Management
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base text-muted-foreground sm:text-lg">
              One centralized CPMS for student group registration, 3-proposal PDF review,
              equal-workload guide allocation, HOD approvals, attendance, and rubric evaluation.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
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

          {/* Flow-style live architecture preview frame */}
          <div className="mx-auto mt-12 max-w-5xl rounded-2xl border bg-card p-4 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <GraduationCap className="size-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold">Prakalp Academic Lifecycle</p>
                  <p className="text-xs text-muted-foreground">
                    Submitted → Coordinator Review → Guide Assigned → Guide Review → HOD Review → Completed
                  </p>
                </div>
              </div>
              <Badge variant="secondary" className="text-xs">
                6-Stage Verified Pipeline
              </Badge>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border bg-muted/30 p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Registered Branches</span>
                  <Building2 className="size-4 text-primary" />
                </div>
                <p className="mt-2 text-2xl font-semibold tabular-nums">28</p>
                <p className="mt-1 text-xs text-muted-foreground">CSE, IT, AI, ECE, ME, CIV & more</p>
              </div>
              <div className="rounded-xl border bg-muted/30 p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Group Size & Locking</span>
                  <Users className="size-4 text-primary" />
                </div>
                <p className="mt-2 text-2xl font-semibold tabular-nums">1–4</p>
                <p className="mt-1 text-xs text-muted-foreground">Cycle-scoped unique membership</p>
              </div>
              <div className="rounded-xl border bg-muted/30 p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Proposal Preferences</span>
                  <FileCheck2 className="size-4 text-primary" />
                </div>
                <p className="mt-2 text-2xl font-semibold tabular-nums">3 PDFs</p>
                <p className="mt-1 text-xs text-muted-foreground">Private / Public visibility control</p>
              </div>
              <div className="rounded-xl border bg-muted/30 p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Edit Window</span>
                  <CalendarClock className="size-4 text-primary" />
                </div>
                <p className="mt-2 text-2xl font-semibold tabular-nums">48 hrs</p>
                <p className="mt-1 text-xs text-muted-foreground">Coordinator-managed extensions</p>
              </div>
            </div>
          </div>
        </section>

        {/* Supported Branches Strip */}
        <section className="border-b bg-muted/20 px-6 py-8 lg:px-12">
          <p className="text-center text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Configured Across 28 Engineering & Technology Departments
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {BRANCH_SAMPLES.map((code) => (
              <Badge key={code} variant="outline" className="bg-background px-2.5 py-0.5 text-xs">
                {code}
              </Badge>
            ))}
            <Badge variant="secondary" className="px-2.5 py-0.5 text-xs">
              +10 more
            </Badge>
          </div>
        </section>

        {/* Features Bento Grid */}
        <section id="features" className="border-b px-6 py-16 lg:px-12 lg:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="outline" className="mb-3 text-xs">
              Features
            </Badge>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Powerful Features, Built for Academic Governance
            </h2>
            <p className="mt-3 text-muted-foreground">
              Every module is backed by PostgreSQL transactions, FastAPI RBAC enforcement, and AdminCN-grade dashboards.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            <Card className="flex flex-col justify-between">
              <CardHeader>
                <div className="mb-2 flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <GitBranch className="size-5" />
                </div>
                <CardTitle className="text-lg">Cross-Department Groups</CardTitle>
                <CardDescription>
                  Students from CSE, IT, ECE, Mechanical, or any of the 28 branches can collaborate in one team with cycle-level membership locking.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="rounded-lg border bg-muted/30 p-3 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Team Capacity</span>
                    <span className="tabular-nums text-muted-foreground">3 / 4 Members</span>
                  </div>
                  <Progress value={75} className="h-1.5" />
                </div>
              </CardContent>
            </Card>

            <Card className="flex flex-col justify-between">
              <CardHeader>
                <div className="mb-2 flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Lock className="size-5" />
                </div>
                <CardTitle className="text-lg">3-Proposal & Secure PDF Vault</CardTitle>
                <CardDescription>
                  Submit 3 ranked proposals with PDF signature validation, Private/Public access controls, and normalized duplicate title detection.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="secondary">Pref #1 · Private</Badge>
                  <Badge variant="outline">Pref #2 · Public</Badge>
                  <Badge variant="secondary">Pref #3 · Private</Badge>
                </div>
              </CardContent>
            </Card>

            <Card className="flex flex-col justify-between">
              <CardHeader>
                <div className="mb-2 flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <UserCheck className="size-5" />
                </div>
                <CardTitle className="text-lg">Equal-Load Guide Allocation</CardTitle>
                <CardDescription>
                  Respects faculty <code className="text-xs">max_groups</code> capacity and student preferences with Coordinator-confirmed suggestions.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-1.5 rounded-lg border bg-muted/30 p-3 text-xs">
                  <div className="flex justify-between">
                    <span>Shared Faculty Load</span>
                    <span className="font-medium">Balanced</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Confirmation</span>
                    <span>Coordinator Required</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="flex flex-col justify-between">
              <CardHeader>
                <div className="mb-2 flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <CheckCircle2 className="size-5" />
                </div>
                <CardTitle className="text-lg">Faculty & HOD Approval Gate</CardTitle>
                <CardDescription>
                  Enforces Faculty Guide review before HOD final approval, with mandatory reasons for rejections and revision requests.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <ShieldCheck className="size-4 text-primary" />
                  <span>Server-enforced workflow state transitions</span>
                </div>
              </CardContent>
            </Card>

            <Card className="flex flex-col justify-between">
              <CardHeader>
                <div className="mb-2 flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <BookOpenCheck className="size-5" />
                </div>
                <CardTitle className="text-lg">Reviews, Attendance & Marks</CardTitle>
                <CardDescription>
                  Schedule review rounds, mark individual student attendance, grade via rubric criteria, and publish marks via Admin + HOD control.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="outline">Review Rounds</Badge>
                  <Badge variant="outline">Attendance</Badge>
                  <Badge variant="outline">Rubrics</Badge>
                </div>
              </CardContent>
            </Card>

            <Card className="flex flex-col justify-between">
              <CardHeader>
                <div className="mb-2 flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <FileSpreadsheet className="size-5" />
                </div>
                <CardTitle className="text-lg">ERP Import & Principal Queries</CardTitle>
                <CardDescription>
                  4-step Student/Faculty CSV import with non-name-only duplicate review, error CSV exports, and Principal remark threads.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <MessageSquare className="size-4 text-primary" />
                  <span>Full audit trail on every import & query</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Role Workspaces Tabs */}
        <section id="roles" className="border-b px-6 py-16 lg:px-12 lg:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="outline" className="mb-3 text-xs">
              6 Role Workspaces
            </Badge>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Tailored Dashboards for Every Institutional Role
            </h2>
            <p className="mt-3 text-muted-foreground">
              Strict department and record-level authorization with seamless role switching for multi-role faculty.
            </p>
          </div>

          <Tabs defaultValue="student" className="mx-auto mt-10 max-w-4xl">
            <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-6">
              {ROLE_CARDS.map((r) => (
                <TabsTrigger key={r.key} value={r.key} className="py-2 text-xs">
                  {r.title}
                </TabsTrigger>
              ))}
            </TabsList>
            {ROLE_CARDS.map((r) => (
              <TabsContent key={r.key} value={r.key} className="mt-4">
                <Card>
                  <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <CardTitle>{r.title} Workspace</CardTitle>
                        <Badge variant="secondary">{r.badge}</Badge>
                      </div>
                      <CardDescription className="mt-1.5 max-w-2xl">
                        {r.summary}
                      </CardDescription>
                    </div>
                    <Button asChild size="sm">
                      <Link href={r.href}>
                        {r.cta}
                        <ArrowRight className="ml-1.5 size-3.5" />
                      </Link>
                    </Button>
                  </CardHeader>
                  <CardContent>
                    <ul className="grid gap-2.5 sm:grid-cols-3">
                      {r.bullets.map((b) => (
                        <li key={b} className="flex items-start gap-2 rounded-lg border bg-muted/30 p-3 text-xs">
                          <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-primary" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              </TabsContent>
            ))}
          </Tabs>
        </section>

        {/* FAQ */}
        <section id="faq" className="border-b px-6 py-16 lg:px-12 lg:py-20">
          <div className="mx-auto max-w-3xl">
            <div className="text-center">
              <Badge variant="outline" className="mb-3 text-xs">
                FAQ
              </Badge>
              <h2 className="text-3xl font-semibold tracking-tight">
                Frequently Asked Questions
              </h2>
            </div>
            <Accordion type="single" collapsible className="mt-8 w-full">
              {FAQS.map((item, idx) => (
                <AccordionItem key={idx} value={`faq-${idx}`}>
                  <AccordionTrigger className="text-left text-sm font-medium">
                    {item.q}
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground">
                    {item.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        {/* Bottom CTA + Footer */}
        <section className="px-6 py-14 lg:px-12">
          <div className="flex flex-col items-center justify-between gap-6 rounded-2xl border bg-card p-8 text-center md:flex-row md:text-left">
            <div>
              <h3 className="text-2xl font-semibold">Ready to Launch This Semester&apos;s Project Cycle?</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Sign in with your institutional account or register a new student group in minutes.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/sign-in">Sign In</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/appform">Open Proposal Form</Link>
              </Button>
            </div>
          </div>

          <footer className="mt-10 flex flex-col items-center justify-between gap-4 border-t pt-6 text-xs text-muted-foreground sm:flex-row">
            <div className="flex items-center gap-2 font-medium text-foreground">
              <FolderKanban className="size-4 text-primary" />
              <span>Prakalp — College Project Registration & Approval System</span>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/#features" className="hover:text-foreground">Features</Link>
              <Link href="/#roles" className="hover:text-foreground">Roles</Link>
              <Link href="/#faq" className="hover:text-foreground">FAQ</Link>
              <Link href="/dashboard" className="hover:text-foreground">Dashboard</Link>
            </div>
          </footer>
        </section>
      </div>
    </div>
  );
}
