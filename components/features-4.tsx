import {
  Building2,
  ClipboardCheck,
  Database,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";

const FEATURES = [
  {
    icon: ShieldCheck,
    title: "4-Role RBAC Security",
    description:
      "Enforced across NextAuth middleware and FastAPI dependencies for Admin, Principal, Faculty/Mentor, and Student accounts.",
  },
  {
    icon: Users,
    title: "Student Group Collaboration",
    description:
      "Students create or join 1–4 member project groups via join codes and manage team rosters in one place.",
  },
  {
    icon: ClipboardCheck,
    title: "Mentor & Principal Approvals",
    description:
      "Faculty mentors inspect proposals and record review decisions while Principals assign mentors across departments.",
  },
  {
    icon: Database,
    title: "PostgreSQL + FastAPI Backend",
    description:
      "Persistent SQLAlchemy + Alembic relational schema with audit logs, role gating, and group ownership checks.",
  },
  {
    icon: Building2,
    title: "AdminCN Analytics Shell",
    description:
      "Campaign-inspired KPI overview cards, Recharts velocity charts, and filterable TanStack data tables.",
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
      <div className="mx-auto max-w-5xl space-y-8 px-6 md:space-y-16">
        <div className="relative z-10 mx-auto max-w-xl space-y-4 text-center">
          <h2 className="text-balance text-3xl font-semibold lg:text-4xl">
            Built for Structured Academic Governance
          </h2>
          <p className="text-muted-foreground">
            From student group formation to mentor reviews and principal oversight, every role
            operates inside a verified workflow.
          </p>
        </div>

        <div className="relative mx-auto grid max-w-4xl divide-x divide-y border *:p-8 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <div key={feature.title} className="space-y-2">
              <div className="flex items-center gap-2">
                <feature.icon className="size-4 text-primary" />
                <h3 className="text-sm font-medium">{feature.title}</h3>
              </div>
              <p className="text-sm text-muted-foreground">{feature.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
