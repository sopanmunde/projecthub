import {
  Building2,
  ClipboardCheck,
  Database,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { TypographyH2, TypographyMuted } from "@/components/ui/typography";

const FEATURES = [
  {
    icon: ShieldCheck,
    title: "6-Role RBAC Security",
    description:
      "Enforced across NextAuth middleware and FastAPI dependencies for Admin, Principal, HOD, Coordinator, Faculty/Mentor, and Student accounts.",
  },
  {
    icon: Users,
    title: "Student Group Collaboration",
    description:
      "Students create or join 1–4 member project groups via join codes and manage team rosters in one place.",
  },
  {
    icon: ClipboardCheck,
    title: "Mentor & HOD Approvals",
    description:
      "Faculty mentors inspect proposals and record review decisions while HODs and Coordinators govern group & guide allocation.",
  },
  {
    icon: Database,
    title: "PostgreSQL + FastAPI Backend",
    description:
      "Persistent SQLAlchemy + Alembic relational schema with audit logs, role gating, and group ownership checks.",
  },
  {
    icon: Building2,
    title: "Shadcn Analytics Workspace",
    description:
      "Campaign-inspired KPI overview cards, Recharts velocity charts, command palette navigation, and paginated TanStack data tables.",
  },
  {
    icon: Sparkles,
    title: "Gemini AI Abstract Checker",
    description:
      "Evaluate proposal abstracts for originality and generate polished academic improvements before submission.",
  },
];

export default function Features() {
  return (
    <section id="features" className="py-12 md:py-20">
      <div className="mx-auto max-w-5xl space-y-8 px-6 md:space-y-12">
        <div className="relative z-10 mx-auto max-w-xl space-y-3 text-center">
          <TypographyH2 className="border-b-0 pb-0 text-balance text-3xl font-semibold lg:text-4xl">
            Built for Structured Academic Governance
          </TypographyH2>
          <TypographyMuted className="text-base">
            From student group formation to mentor reviews and principal
            oversight, every role operates inside a verified workflow.
          </TypographyMuted>
        </div>

        <div className="mx-auto grid max-w-4xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <Card key={feature.title} className="shadow-xs transition-shadow hover:shadow-md">
              <CardHeader>
                <div className="mb-2 flex size-9 items-center justify-center rounded-lg border bg-primary/10 text-primary">
                  <feature.icon className="size-4" />
                </div>
                <CardTitle className="text-base">{feature.title}</CardTitle>
                <CardDescription className="text-sm leading-relaxed">
                  {feature.description}
                </CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
