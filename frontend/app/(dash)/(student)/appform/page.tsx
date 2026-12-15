"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StudentProposalForm } from "@/components/appform/student-proposal-form";
import { Button } from "@/components/ui/button";

export default function AppFormPage() {
  return (
    <div className="space-y-4">
      <div className="w-full">
        <Button variant="ghost" size="sm" className="h-7 px-2" asChild>
          <Link href="/dashboard/student">
            <ArrowLeft className="mr-1 size-3.5" />
            Back to Dashboard
          </Link>
        </Button>
      </div>
      <StudentProposalForm />
    </div>
  );
}
