"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  Building2,
  CalendarClock,
  Compass,
  Cpu,
  FileCheck2,
  FileSpreadsheet,
  FolderKanban,
  GitBranch,
  GraduationCap,
  HelpCircle,
  Home,
  LayoutDashboard,
  Lock,
  LogIn,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  Zap,
  Car,
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AnimatedBeam } from "@/components/magicui/animated-beam";
import { AnimatedShinyText } from "@/components/magicui/animated-shiny-text";
import { BorderBeam } from "@/components/magicui/border-beam";
import { Dock } from "@/components/magicui/dock";
import { Marquee } from "@/components/magicui/marquee";
import { Meteors } from "@/components/magicui/meteors";
import { NumberTicker } from "@/components/magicui/number-ticker";
import { OrbitingCircles } from "@/components/magicui/orbiting-circles";
import { ScrollReveal } from "@/components/magicui/scroll-reveal";
import { SparklesText } from "@/components/magicui/sparkles-text";
import { TypingAnimation } from "@/components/magicui/typing-animation";
import { WordRotate } from "@/components/magicui/word-rotate";

const FLOW_VARS = {
  "--flow-text-primary": "lab(98.26 0 0)",
  "--flow-text-secondary": "lab(66.128 -0.0000298023 0.0000119209)",
  "--flow-surface-base": "#000000",
  "--flow-surface-muted": "lab(7.78201 -0.0000149012 0)",
  "--flow-surface-strong": "lab(15.204 0 -0.00000596046)",
  "--flow-border-default": "lab(100 0 0 / 0.1)",
  "--flow-border-strong": "lab(100 0 0 / 0.15)",
  "--flow-focus-ring": "oklab(0.555999 -0.00000530481 0.000012964 / 0.5)",
} as React.CSSProperties;

const ALL_28_BRANCHES = [
  "CSE", "CE", "IT", "AI", "AIDS", "AIML", "CSBS", "ECE", "ENTC", "ECM",
  "EE", "EEE", "EIE", "ME", "MCT", "ARB", "AU", "IPE", "CIV", "EV",
  "CH", "MMT", "MIN", "BT", "BM", "AG", "AE", "AO",
];

interface ProjectTrack {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  image: string;
  imageAlt: string;
  branches: string[];
  highlights: string[];
  projects: { name: string; domain: string; team: string }[];
}

const PROJECT_TRACKS: ProjectTrack[] = [
  {
    id: "computer",
    badge: "CSE · CE · IT",
    title: "Computer & Distributed Systems Projects",
    subtitle:
      "Full-stack platforms, cloud-native microservices, cybersecurity telemetry, and real-time collaborative developer tools.",
    image: "/images/showcase-computer.jpg",
    imageAlt: "3D studio render of a distributed computer systems cluster",
    branches: ["CSE", "CE", "IT", "CSBS", "ECM"],
    highlights: [
      "Architecture & API blueprint PDFs with cycle-locked teams",
      "Automated duplicate-title similarity screening",
      "Git & milestone deliverable tracking per sprint",
    ],
    projects: [
      { name: "Zero-Trust Campus Cloud Telemetry", domain: "Distributed Systems", team: "4 Members · CSE + IT" },
      { name: "Real-Time Collaborative Code Judge", domain: "Cloud & Compilers", team: "3 Members · CE" },
      { name: "Blockchain Academic Credential Vault", domain: "Security & Web3", team: "4 Members · CSE" },
    ],
  },
  {
    id: "mechanical",
    badge: "ME · AU · MCT",
    title: "Mechanical & Realistic Car Model Building",
    subtitle:
      "Precision CAD chassis modeling, aerodynamic CFD wind-tunnel simulation, EV powertrain packaging, and realistic 3D car prototypes.",
    image: "/images/showcase-mechanical.jpg",
    imageAlt: "Photorealistic 3D CAD render of a realistic sports car chassis and powertrain",
    branches: ["ME", "AU", "MCT", "ARB", "IPE"],
    highlights: [
      "Realistic 3D car chassis & suspension CAD documentation",
      "Cross-department ME + ECE + CSE mechatronics teams",
      "Workshop review rounds with rubric-based jury scoring",
    ],
    projects: [
      { name: "Realistic EV Sports Car Chassis & Aero Body", domain: "3D CAD & Aerodynamics", team: "4 Members · ME + AU" },
      { name: "Active Double-Wishbone Suspension Rig", domain: "Vehicle Dynamics", team: "3 Members · ME + MCT" },
      { name: "Regenerative Braking Thermal Simulator", domain: "Powertrain & FEA", team: "4 Members · AU + EEE" },
    ],
  },
  {
    id: "ai",
    badge: "AI · AIDS · AIML",
    title: "Artificial Intelligence & Vision Projects",
    subtitle:
      "Autonomous perception pipelines, domain-tuned LLMs, predictive industrial diagnostics, and multimodal research systems.",
    image: "/images/showcase-ai.jpg",
    imageAlt: "3D studio render of a multi-layer neural network and computer vision rig",
    branches: ["AI", "AIDS", "AIML", "ECE", "BT"],
    highlights: [
      "Dataset & model card methodology inside proposal PDFs",
      "Private visibility protection for patentable AI research",
      "Faculty Guide preference ranking & equal-load allocation",
    ],
    projects: [
      { name: "Autonomous LiDAR & Vision Lane Perception", domain: "Computer Vision", team: "4 Members · AI + ECE" },
      { name: "Multimodal Clinical Triage Assistant", domain: "Applied LLMs", team: "3 Members · AIML" },
      { name: "Predictive CNC Tool-Wear Anomaly Engine", domain: "Industrial AI", team: "4 Members · AIDS + ME" },
    ],
  },
  {
    id: "civil",
    badge: "CIV · EV",
    title: "Civil Infrastructure & Structural BIM Projects",
    subtitle:
      "Cable-stayed bridge seismic analysis, sustainable green concrete mixes, smart urban drainage, and 3D structural BIM modeling.",
    image: "/images/showcase-civil.jpg",
    imageAlt: "3D structural BIM render of a cable-stayed bridge and high-rise",
    branches: ["CIV", "EV", "AG", "MIN"],
    highlights: [
      "Structural load & STAAD/ETABS analysis reports in PDFs",
      "Cross-department Civil + AI smart-city sensor integration",
      "Field-test milestone verification & faculty rubric scoring",
    ],
    projects: [
      { name: "Seismic Base-Isolated Cable-Stayed Bridge BIM", domain: "Structural Engineering", team: "4 Members · CIV" },
      { name: "Self-Healing Geopolymer Green Concrete Mix", domain: "Sustainable Materials", team: "3 Members · CIV + EV" },
      { name: "IoT Flood & Stormwater Telemetry Grid", domain: "Hydrology & Smart Cities", team: "4 Members · CIV + ECE" },
    ],
  },
  {
    id: "electrical",
    badge: "EE · EEE · EIE",
    title: "Electrical Smart Grids & Power Electronics Projects",
    subtitle:
      "Solar/wind MPPT microgrids, EV fast-charging bidirectional inverters, fault-tolerant substation protection, and embedded motor drives.",
    image: "/images/showcase-electrical.jpg",
    imageAlt: "3D dark studio render of a smart microgrid substation and EV fast-charging inverter",
    branches: ["EE", "EEE", "EIE", "ENTC"],
    highlights: [
      "Circuit schematic & MATLAB/Simulink validation PDFs",
      "Joint Electrical + Mechanical EV powertrain capstones",
      "Lab review attendance & rubric marks governance",
    ],
    projects: [
      { name: "Bidirectional V2G EV Fast-Charging Inverter", domain: "Power Electronics", team: "4 Members · EE + EEE" },
      { name: "AI-Assisted Microgrid Fault Localization", domain: "Smart Grids & Protection", team: "4 Members · EEE + AI" },
      { name: "Dual-Axis Solar MPPT Hybrid Controller", domain: "Renewable Energy", team: "3 Members · EE + EIE" },
    ],
  },
];

const DEPT_WORKFLOW_STEPS = [
  {
    icon: Users,
    title: "Cross-Department Team Registration",
    desc: "Students from Computer, Mechanical, Civil, Electrical, and AI branches form 1–4 member groups with cycle-scoped unique membership locks in PostgreSQL.",
  },
  {
    icon: Lock,
    title: "3-Proposal PDF Vault & Duplicate Check",
    desc: "Upload 3 ranked proposals with PDF signature validation, Private/Public visibility rules, and automatic normalized duplicate-title detection.",
  },
  {
    icon: UserCheck,
    title: "Equal-Load Faculty Guide Allocation",
    desc: "Coordinators run Equal-Load Suggest to balance faculty max_groups capacity and student preferences—always finalized with explicit Coordinator confirmation.",
  },
  {
    icon: ShieldCheck,
    title: "Faculty Review, Attendance & HOD Approval",
    desc: "Enforces Faculty Guide recommendation before HOD final approval, tracks per-student Present/Absent attendance, and gates student marks visibility.",
  },
];

const FAQS = [
  {
    q: "What is Prakalp CPMS?",
    a: "Prakalp is a centralized College Project Registration & Approval Management System connecting Students, Coordinators, Faculty Guides, HODs, Principal, and Admins in one PostgreSQL-backed workflow.",
  },
  {
    q: "Can Computer, Mechanical, Civil, Electrical, and AI students form one team?",
    a: "Yes. Cross-department teams of 1 to 4 members are supported across all 28 registered branches, with cycle-level membership locking so no student joins two groups at once.",
  },
  {
    q: "How are Private and Public proposal PDFs protected?",
    a: "PDFs are validated for actual file signature and size (150 KB or 200 KB) and served through authenticated FastAPI endpoints. Private proposals are restricted to group members, assigned guide, Coordinator, HOD, and Principal read-only access.",
  },
  {
    q: "How does Equal-Workload Guide Allocation work?",
    a: "The Equal-Load Suggest engine balances active group counts against each faculty member's max_groups capacity and student preferences. Coordinators must explicitly confirm every assignment.",
  },
  {
    q: "When can students view their evaluation marks?",
    a: "Marks remain hidden from students by default and enforced on the FastAPI backend. Once evaluations are finalized, the HOD requests publication and the Admin enables student visibility.",
  },
];

const DOCK_ITEMS = [
  { label: "Home", href: "/#home", icon: Home },
  { label: "Disciplines", href: "/#showcase", icon: Cpu },
  { label: "Departments", href: "/#workflow", icon: GitBranch },
  { label: "FAQ", href: "/#faq", icon: HelpCircle },
  { label: "Proposal Form", href: "/appform", icon: FileSpreadsheet },
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Sign In", href: "/sign-in", icon: LogIn },
];

export function BaukitLanding() {
  const [activeTrackIdx, setActiveTrackIdx] = React.useState(0);
  const trackRefs = React.useRef<(HTMLDivElement | null)[]>([]);

  React.useEffect(() => {
    const elements = trackRefs.current.filter(Boolean) as HTMLDivElement[];
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idxAttr = entry.target.getAttribute("data-track-index");
            if (idxAttr !== null) {
              setActiveTrackIdx(Number(idxAttr));
            }
          }
        }
      },
      { rootMargin: "-35% 0px -45% 0px", threshold: 0.05 }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const activeTrack = PROJECT_TRACKS[activeTrackIdx] ?? PROJECT_TRACKS[0];

  return (
    <div
      style={FLOW_VARS}
      className="min-h-screen bg-[var(--flow-surface-base)] pb-24 text-[var(--flow-text-primary)] antialiased"
    >
      {/* Framed Flow Container */}
      <div className="mx-auto w-full max-w-7xl border-x border-[var(--flow-border-default)]">
        {/* Hero Section */}
        <section
          id="home"
          className="relative overflow-hidden border-b border-[var(--flow-border-default)] px-6 py-16 lg:px-12 lg:py-24"
        >
          <Meteors />

          <div className="relative z-10 mx-auto max-w-3xl text-center">
            <h1 className="text-balance text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">
              Build &amp; Govern{" "}
              <SparklesText>
                <WordRotate
                  words={[
                    "Computer Systems",
                    "Realistic Car Models",
                    "AI & Vision",
                    "Civil Structures",
                    "Electrical Grids",
                  ]}
                />
              </SparklesText>
            </h1>

            <p className="mx-auto mt-5 min-h-[3.5rem] max-w-2xl text-base leading-relaxed text-[var(--flow-text-secondary)] sm:text-lg">
              <TypingAnimation text="One centralized CPMS for cross-department team registration, 3-proposal PDF review, equal-workload guide allocation, HOD approvals, attendance, and rubric marks." />
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button
                asChild
                size="lg"
                className="group bg-[#f5f2ec] text-[#000000] transition-all duration-150 hover:scale-[1.02] hover:bg-[#c3bdb2] active:scale-[0.98]"
              >
                <Link href="/dashboard">
                  <AnimatedShinyText className="text-[#000000]">
                    Open Workspace
                  </AnimatedShinyText>
                  <ArrowRight className="ml-2 size-4 transition-transform duration-150 group-hover:translate-x-1" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-[var(--flow-border-strong)] bg-[var(--flow-surface-muted)] text-[var(--flow-text-primary)] transition-all duration-150 hover:scale-[1.02] hover:bg-[var(--flow-surface-strong)] active:scale-[0.98]"
              >
                <Link href="/sign-up">Register Student Group</Link>
              </Button>
            </div>
          </div>

          {/* NumberTicker KPI Strip */}
          <ScrollReveal className="relative z-10 mx-auto mt-12 grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Engineering Branches", num: 28, suffix: "", sub: "Computer, Mech, Civil, Electrical, AI", icon: Building2 },
              { label: "Max Team Size", num: 4, suffix: " Members", sub: "Cycle-scoped unique lock", icon: Users },
              { label: "Proposal Vault", num: 3, suffix: " PDFs", sub: "Private / Public access control", icon: FileCheck2 },
              { label: "Edit Window", num: 48, suffix: " hrs", sub: "Coordinator deadline tracking", icon: CalendarClock },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="rounded-[14px] border border-[var(--flow-border-default)] bg-[var(--flow-surface-muted)] p-4 transition-colors duration-150 hover:border-[var(--flow-border-strong)]"
                >
                  <div className="flex items-center justify-between text-xs text-[var(--flow-text-secondary)]">
                    <span>{item.label}</span>
                    <Icon className="size-4 text-[var(--flow-text-primary)]" />
                  </div>
                  <p className="mt-2 text-2xl font-semibold tabular-nums">
                    <NumberTicker value={item.num} />
                    {item.suffix}
                  </p>
                  <p className="mt-1 text-xs text-[var(--flow-text-secondary)]">{item.sub}</p>
                </div>
              );
            })}
          </ScrollReveal>

          {/* Marquee 3D Showcase of All 28 Branches */}
          <div className="relative z-10 mx-auto mt-10 max-w-5xl overflow-hidden rounded-[14px] border border-[var(--flow-border-default)] bg-[var(--flow-surface-muted)] p-4 [perspective:600px]">
            <div className="space-y-2 [transform:rotateX(14deg)]">
              <Marquee className="py-1 [--duration:28s]">
                {ALL_28_BRANCHES.slice(0, 14).map((code) => (
                  <span
                    key={code}
                    className="rounded-lg border border-[var(--flow-border-strong)] bg-black/80 px-3 py-1.5 font-mono text-xs text-[var(--flow-text-primary)]"
                  >
                    {code}
                  </span>
                ))}
              </Marquee>
              <Marquee reverse className="py-1 [--duration:32s]">
                {ALL_28_BRANCHES.slice(14).map((code) => (
                  <span
                    key={code}
                    className="rounded-lg border border-[var(--flow-border-strong)] bg-black/80 px-3 py-1.5 font-mono text-xs text-emerald-300"
                  >
                    {code}
                  </span>
                ))}
              </Marquee>
            </div>
          </div>
        </section>

        {/* 5 Engineering Disciplines — Stacked Vertically (One Down One) with Scroll Motion & Borderless Images */}
        <section
          id="showcase"
          className="border-b border-[var(--flow-border-default)] px-6 py-16 lg:px-12 lg:py-24"
        >
          <ScrollReveal className="mx-auto max-w-2xl text-center">
            <Badge
              variant="outline"
              className="mb-3 border-[var(--flow-border-strong)] bg-[var(--flow-surface-muted)] text-xs text-[var(--flow-text-secondary)]"
            >
              5 Engineering Disciplines
            </Badge>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Computer, Realistic Car Modeling, AI, Civil &amp; Electrical
            </h2>
            <p className="mt-3 text-sm text-[var(--flow-text-secondary)] sm:text-base">
              Each department track runs its own real-world capstones, faculty panels, and rubric evaluations.
            </p>
          </ScrollReveal>

          <div className="mx-auto mt-16 grid max-w-6xl gap-12 lg:grid-cols-12">
            {/* Left Scrolling Disciplines (Sticky-Scroll Triggered) */}
            <div className="space-y-16 lg:col-span-6 lg:space-y-40 lg:py-16">
              {PROJECT_TRACKS.map((track, idx) => {
                const isActive = idx === activeTrackIdx;
                return (
                  <div
                    key={track.id}
                    data-track-index={idx}
                    ref={(el) => {
                      trackRefs.current[idx] = el;
                    }}
                    onClick={() => setActiveTrackIdx(idx)}
                    className={`cursor-pointer transition-opacity duration-500 ${
                      isActive ? "opacity-100" : "lg:opacity-35 lg:hover:opacity-75"
                    }`}
                  >
                    <ScrollReveal delayMs={40} className="space-y-4">
                      {/* Mobile / Tablet inline borderless 3D render */}
                      <div className="lg:hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={track.image}
                          alt={track.imageAlt}
                          className="h-64 w-full object-contain sm:h-72"
                        />
                      </div>

                      <h3 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                        {track.title}
                      </h3>
                      <p className="truncate text-sm text-[var(--flow-text-secondary)]">
                        {track.subtitle}
                      </p>
                      <div className="pt-1">
                        <Button
                          asChild
                          size="sm"
                          className="group bg-[#f5f2ec] text-[#000000] transition-all duration-150 hover:bg-[#c3bdb2]"
                        >
                          <Link href="/appform">
                            Submit Proposal in This Track
                            <ArrowRight className="ml-1.5 size-3.5 transition-transform duration-150 group-hover:translate-x-1" />
                          </Link>
                        </Button>
                      </div>
                    </ScrollReveal>
                  </div>
                );
              })}
            </div>

            {/* Right Sticky Box Card for 3D Images (Desktop) */}
            <div className="hidden lg:block lg:col-span-6">
              <div className="lg:sticky lg:top-28">
                <div className="relative rounded-[14px] border border-[var(--flow-border-strong)] bg-[var(--flow-surface-muted)] p-6">
                  <span className="absolute left-3 top-3 text-xs text-[var(--flow-text-secondary)]">+</span>
                  <span className="absolute right-3 top-3 text-xs text-[var(--flow-text-secondary)]">+</span>
                  <span className="absolute bottom-3 left-3 text-xs text-[var(--flow-text-secondary)]">+</span>
                  <span className="absolute bottom-3 right-3 text-xs text-[var(--flow-text-secondary)]">+</span>

                  <div className="relative h-[400px] w-full overflow-hidden rounded-[10px] border border-[var(--flow-border-default)] bg-black/80 p-4">
                    {PROJECT_TRACKS.map((track, idx) => {
                      const isActive = idx === activeTrackIdx;
                      return (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={track.id}
                          src={track.image}
                          alt={track.imageAlt}
                          className={`absolute inset-4 h-[calc(100%-2rem)] w-[calc(100%-2rem)] object-contain transition-all duration-500 ease-out ${
                            isActive
                              ? "translate-y-0 scale-100 opacity-100"
                              : "pointer-events-none translate-y-4 scale-95 opacity-0"
                          }`}
                        />
                      );
                    })}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[var(--flow-border-default)] pt-3 text-xs text-[var(--flow-text-secondary)]">
                    <span className="font-mono text-[var(--flow-text-primary)]">
                      0{activeTrackIdx + 1} / 0{PROJECT_TRACKS.length} · {activeTrack.title}
                    </span>
                    <span className="font-mono">{activeTrack.badge}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How Department Projects Work — Flow 2-Column Sticky Scroll Layout (Images 2–4) */}
        <section
          id="workflow"
          className="border-b border-[var(--flow-border-default)] px-6 py-16 lg:px-12 lg:py-24"
        >
          <ScrollReveal className="mx-auto max-w-2xl text-center">
            <Badge
              variant="outline"
              className="mb-3 border-[var(--flow-border-strong)] bg-[var(--flow-surface-muted)] text-[var(--flow-text-secondary)] text-xs"
            >
              Departments Workflow
            </Badge>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              How Prakalp Powers Department Projects
            </h2>
            <p className="mt-3 text-sm text-[var(--flow-text-secondary)]">
              Built to simplify group registration, guide allocation, and final HOD approval across every department.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Button
                asChild
                size="sm"
                className="group bg-[#f5f2ec] text-[#000000] hover:bg-[#c3bdb2]"
              >
                <Link href="/appform">
                  Start Building Now
                  <ArrowRight className="ml-1.5 size-3.5 transition-transform duration-150 group-hover:translate-x-1" />
                </Link>
              </Button>
              <Button
                asChild
                size="sm"
                variant="outline"
                className="border-[var(--flow-border-strong)] bg-[var(--flow-surface-muted)] text-[var(--flow-text-primary)] hover:bg-[var(--flow-surface-strong)]"
              >
                <Link href="/dashboard">Learn More</Link>
              </Button>
            </div>
          </ScrollReveal>

          <div className="mt-16 grid gap-12 lg:grid-cols-12">
            {/* Left Scrolling Steps */}
            <div className="space-y-16 lg:col-span-6">
              {DEPT_WORKFLOW_STEPS.map((step, i) => {
                const Icon = step.icon;
                return (
                  <ScrollReveal key={step.title} delayMs={i * 40} className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="flex size-9 items-center justify-center rounded-lg border border-[var(--flow-border-strong)] bg-[var(--flow-surface-muted)]">
                        <Icon className="size-4 text-emerald-400" />
                      </div>
                      <h3 className="text-lg font-semibold">{step.title}</h3>
                    </div>
                    <p className="text-sm leading-relaxed text-[var(--flow-text-secondary)]">
                      {step.desc}
                    </p>
                  </ScrollReveal>
                );
              })}
            </div>

            {/* Right Sticky Preview Card with Corner Crosshairs */}
            <div className="lg:col-span-6">
              <div className="lg:sticky lg:top-24">
                <div className="relative rounded-[14px] border border-[var(--flow-border-strong)] bg-[var(--flow-surface-muted)] p-6">
                  <span className="absolute left-3 top-3 text-xs text-[var(--flow-text-secondary)]">+</span>
                  <span className="absolute right-3 top-3 text-xs text-[var(--flow-text-secondary)]">+</span>
                  <span className="absolute bottom-3 left-3 text-xs text-[var(--flow-text-secondary)]">+</span>
                  <span className="absolute bottom-3 right-3 text-xs text-[var(--flow-text-secondary)]">+</span>

                  <div className="relative flex h-64 items-center justify-center overflow-hidden rounded-[10px] border border-[var(--flow-border-default)] bg-black/80">
                    <div className="z-10 flex size-14 items-center justify-center rounded-2xl border border-[var(--flow-border-strong)] bg-black">
                      <GraduationCap className="size-6 text-emerald-400" />
                    </div>
                    <OrbitingCircles radius={64} duration={18}>
                      <Cpu className="size-4 text-sky-400" />
                      <Car className="size-4 text-amber-400" />
                      <Sparkles className="size-4 text-violet-400" />
                    </OrbitingCircles>
                    <OrbitingCircles radius={105} duration={26} reverse>
                      <Compass className="size-4 text-emerald-400" />
                      <Zap className="size-4 text-rose-400" />
                      <ShieldCheck className="size-4 text-sky-300" />
                      <BookOpenCheck className="size-4 text-amber-300" />
                    </OrbitingCircles>
                  </div>

                  <div className="mt-5 space-y-3">
                    <div className="grid grid-cols-4 gap-2 text-center text-[11px] font-medium">
                      <div className="rounded-lg border border-[var(--flow-border-default)] bg-black/70 p-2">
                        Submitted
                      </div>
                      <div className="rounded-lg border border-[var(--flow-border-default)] bg-black/70 p-2">
                        Coordinator
                      </div>
                      <div className="rounded-lg border border-[var(--flow-border-default)] bg-black/70 p-2">
                        Guide
                      </div>
                      <div className="rounded-lg border border-[var(--flow-border-default)] bg-black/70 p-2 text-emerald-300">
                        Approved
                      </div>
                    </div>
                    <AnimatedBeam />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ — Exact Flow 2-Column Layout (Image 5) */}
        <section
          id="faq"
          className="border-b border-[var(--flow-border-default)] px-6 py-16 lg:px-12 lg:py-24"
        >
          <ScrollReveal className="mx-auto max-w-2xl text-center">
            <Badge
              variant="outline"
              className="mb-3 border-[var(--flow-border-strong)] bg-[var(--flow-surface-muted)] text-xs text-[var(--flow-text-secondary)]"
            >
              FAQ
            </Badge>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Frequently asked questions
            </h2>
            <p className="mt-3 text-sm text-[var(--flow-text-secondary)]">
              Quick answers to help you understand how Prakalp powers your institution&apos;s project lifecycle.
            </p>
          </ScrollReveal>

          <ScrollReveal className="mt-12 grid items-start gap-8 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <Accordion type="single" collapsible className="w-full">
                {FAQS.map((item, idx) => (
                  <AccordionItem
                    key={idx}
                    value={`faq-${idx}`}
                    className="border-[var(--flow-border-default)]"
                  >
                    <AccordionTrigger className="text-left text-sm font-medium">
                      {item.q}
                    </AccordionTrigger>
                    <AccordionContent className="text-xs leading-relaxed text-[var(--flow-text-secondary)]">
                      {item.a}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>

            <div className="relative rounded-[14px] border border-[var(--flow-border-strong)] bg-[var(--flow-surface-muted)] p-5 lg:col-span-6">
              <span className="absolute left-3 top-3 text-xs text-[var(--flow-text-secondary)]">+</span>
              <span className="absolute right-3 top-3 text-xs text-[var(--flow-text-secondary)]">+</span>
              <span className="absolute bottom-3 left-3 text-xs text-[var(--flow-text-secondary)]">+</span>
              <span className="absolute bottom-3 right-3 text-xs text-[var(--flow-text-secondary)]">+</span>

              <div className="space-y-4 rounded-[10px] border border-[var(--flow-border-default)] bg-black/80 p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold">Live Institutional Governance</p>
                    <p className="text-xs text-[var(--flow-text-secondary)]">
                      Real-time PostgreSQL + FastAPI RBAC metrics
                    </p>
                  </div>
                  <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-xs text-emerald-400">
                    Active Cycle
                  </Badge>
                </div>

                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-lg border border-[var(--flow-border-default)] bg-[var(--flow-surface-muted)] p-3">
                    <p className="text-lg font-bold tabular-nums">28</p>
                    <p className="text-[11px] text-[var(--flow-text-secondary)]">Branches</p>
                  </div>
                  <div className="rounded-lg border border-[var(--flow-border-default)] bg-[var(--flow-surface-muted)] p-3">
                    <p className="text-lg font-bold tabular-nums">6</p>
                    <p className="text-[11px] text-[var(--flow-text-secondary)]">RBAC Roles</p>
                  </div>
                  <div className="rounded-lg border border-[var(--flow-border-default)] bg-[var(--flow-surface-muted)] p-3">
                    <p className="text-lg font-bold tabular-nums">48h</p>
                    <p className="text-[11px] text-[var(--flow-text-secondary)]">Edit Window</p>
                  </div>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </section>

        {/* Bottom CTA Banner (Exact Flow Layout with Side Leaf Design) */}
        <section className="relative border-b border-[var(--flow-border-default)] px-6 pt-20 pb-16 lg:px-12">
          {/* Subtle dotted backdrop fading behind the CTA card */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(rgba(255,255,255,0.18)_1px,transparent_1px)] [background-size:14px_14px] [mask-image:linear-gradient(to_bottom,transparent,black_50%,transparent)]"
          />
          <ScrollReveal>
            <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#1b1b1b] px-6 py-16 text-center shadow-2xl">
              <BorderBeam size={260} duration={14} />

              {/* Left Side Leaf Design */}
              <svg
                aria-hidden="true"
                viewBox="0 0 180 200"
                className="pointer-events-none absolute -bottom-2 left-0 h-44 w-40 text-white/[0.14] sm:h-52 sm:w-48"
                fill="currentColor"
              >
                <path d="M18 18 C82 18 134 38 156 84 C112 88 70 84 36 58 C24 48 18 34 18 18 Z" />
                <path d="M10 92 C66 92 108 106 126 142 C84 148 52 146 28 130 L10 190 Z" />
              </svg>

              {/* Right Side Leaf Design (Mirrored) */}
              <svg
                aria-hidden="true"
                viewBox="0 0 180 200"
                className="pointer-events-none absolute -bottom-2 right-0 h-44 w-40 -scale-x-100 text-white/[0.14] sm:h-52 sm:w-48"
                fill="currentColor"
              >
                <path d="M18 18 C82 18 134 38 156 84 C112 88 70 84 36 58 C24 48 18 34 18 18 Z" />
                <path d="M10 92 C66 92 108 106 126 142 C84 148 52 146 28 130 L10 190 Z" />
              </svg>

              <div className="relative z-10">
                <h2 className="text-3xl font-semibold tracking-tight text-[#f5f2ec] sm:text-4xl">
                  Take Control of Your College Projects
                </h2>
                <p className="mx-auto mt-3 max-w-xl text-xs text-[var(--flow-text-secondary)] sm:text-sm">
                  Join Prakalp and get a complete overview of your student teams, proposals, guide allocations, and evaluations from one unified dashboard.
                </p>
                <form
                  action="/sign-up"
                  className="mx-auto mt-8 flex max-w-md items-center gap-2 rounded-xl border border-white/15 bg-black/90 p-1.5"
                >
                  <Input
                    type="email"
                    placeholder="Your institutional email"
                    aria-label="Your institutional email"
                    className="border-0 bg-transparent text-xs text-[#f5f2ec] placeholder:text-[var(--flow-text-secondary)] focus-visible:ring-0"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    className="shrink-0 rounded-lg bg-[#f5f2ec] px-4 text-xs font-medium text-[#000000] hover:bg-[#d8d3c9]"
                  >
                    Get started
                  </Button>
                </form>
              </div>
            </div>
          </ScrollReveal>
        </section>

        {/* Multi-Column Flow Footer (Exact Image 5 Layout) */}
        <footer className="px-6 py-12 lg:px-12">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="space-y-3 md:col-span-4">
              <div className="flex items-center gap-2 text-base font-semibold">
                <FolderKanban className="size-5 text-emerald-400" />
                <span>Prakalp</span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--flow-text-secondary)]">
                Prakalp centralizes student group formation, 3-proposal PDF review, equal-workload guide allocation, and final marks governance.
              </p>
            </div>

            <div className="space-y-2.5 text-xs md:col-span-2">
              <p className="font-semibold text-[var(--flow-text-primary)]">Platform</p>
              <ul className="space-y-2 text-[var(--flow-text-secondary)]">
                <li><Link href="/#showcase" className="hover:text-[var(--flow-text-primary)]">Disciplines</Link></li>
                <li><Link href="/#workflow" className="hover:text-[var(--flow-text-primary)]">Departments</Link></li>
                <li><Link href="/#faq" className="hover:text-[var(--flow-text-primary)]">FAQ</Link></li>
                <li><Link href="/appform" className="hover:text-[var(--flow-text-primary)]">Proposal Form</Link></li>
              </ul>
            </div>

            <div className="space-y-2.5 text-xs md:col-span-2">
              <p className="font-semibold text-[var(--flow-text-primary)]">Workspaces</p>
              <ul className="space-y-2 text-[var(--flow-text-secondary)]">
                <li><Link href="/dashboard/student" className="hover:text-[var(--flow-text-primary)]">Student</Link></li>
                <li><Link href="/dashboard/coordinator" className="hover:text-[var(--flow-text-primary)]">Coordinator</Link></li>
                <li><Link href="/dashboard/mentor" className="hover:text-[var(--flow-text-primary)]">Faculty Guide</Link></li>
                <li><Link href="/dashboard/hod" className="hover:text-[var(--flow-text-primary)]">HOD &amp; Principal</Link></li>
              </ul>
            </div>

            <div className="space-y-3 text-xs md:col-span-4">
              <p className="font-semibold text-[var(--flow-text-primary)]">Quick Access</p>
              <p className="text-[var(--flow-text-secondary)]">
                Jump directly into your institutional workspace or register a new project team.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm" variant="outline" className="border-[var(--flow-border-strong)] bg-[var(--flow-surface-muted)] text-xs">
                  <Link href="/sign-in">Sign In</Link>
                </Button>
                <Button asChild size="sm" className="bg-[#f5f2ec] text-[#000000] hover:bg-[#c3bdb2] text-xs">
                  <Link href="/dashboard">Open Dashboard</Link>
                </Button>
              </div>
            </div>
          </div>

          {/* Outlined Architectural Brand Wordmark */}
          <div className="mt-14 select-none overflow-hidden pb-4" aria-hidden="true">
            <svg
              viewBox="0 0 1120 195"
              className="w-full h-auto"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              {/* Two-pillar architectural mark */}
              <path
                d="M16 32 L78 6 V182 H16 Z"
                stroke="rgba(255,255,255,0.18)"
                strokeWidth="1.4"
              />
              <path
                d="M102 68 L164 90 V182 H102 Z"
                stroke="rgba(255,255,255,0.18)"
                strokeWidth="1.4"
              />
              {/* Outlined wordmark with capital P */}
              <text
                x="220"
                y="176"
                fill="none"
                stroke="rgba(255,255,255,0.18)"
                strokeWidth="1.35"
                fontFamily="var(--font-geist-sans), Geist, system-ui, sans-serif"
                fontSize="215"
                fontWeight="700"
                letterSpacing="-6"
              >
                Prakalp
              </text>
            </svg>
          </div>

          <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-[var(--flow-border-default)] pt-6 text-xs text-[var(--flow-text-secondary)] sm:flex-row">
            <p>Copyright © 2026 Prakalp. All rights reserved.</p>
            <div className="flex flex-wrap items-center gap-6">
              <Link href="/#showcase" className="hover:text-[var(--flow-text-primary)]">Disciplines</Link>
              <Link href="/#workflow" className="hover:text-[var(--flow-text-primary)]">Departments</Link>
              <Link href="/appform" className="hover:text-[var(--flow-text-primary)]">Proposal Form</Link>
              <span>College Project Governance</span>
            </div>
          </div>
        </footer>
      </div>

      {/* Magic UI Floating Dock */}
      <Dock items={DOCK_ITEMS} />
    </div>
  );
}
