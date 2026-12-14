"use client";

import { BookOpen, CalendarDays } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface WorksheetVerificationProps {
  academicYear: string;
  yearOfStudy: string;
  phase: string;
  onChange: (patch: {
    academicYear?: string;
    yearOfStudy?: string;
    phase?: string;
  }) => void;
  disabled?: boolean;
}

const ACADEMIC_YEARS = ["2023-2024", "2024-2025", "2025-2026", "2026-2027"];
const YEARS_OF_STUDY = [
  "First Year",
  "Second Year",
  "Third Year",
  "Final Year",
];
const PHASES = ["Phase I", "Phase II"];

export function WorksheetVerification({
  academicYear,
  yearOfStudy,
  phase,
  onChange,
  disabled = false,
}: WorksheetVerificationProps) {
  return (
    <Card className="shadow-xs transition-all hover:border-primary/60">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-xl">
          <CalendarDays className="h-5 w-5 text-primary" />
          Academic Information
        </CardTitle>
        <CardDescription>
          Select your academic year, year of study, and project phase.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup className="grid gap-6 md:grid-cols-3">
          <Field>
            <FieldLabel htmlFor="academic-year-select">Academic Year</FieldLabel>
            <Select
              value={academicYear}
              onValueChange={(value) => onChange({ academicYear: value })}
              disabled={disabled}
            >
              <SelectTrigger id="academic-year-select">
                <SelectValue placeholder="Select academic year" />
              </SelectTrigger>
              <SelectContent>
                {ACADEMIC_YEARS.map((year) => (
                  <SelectItem key={year} value={year}>
                    {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel htmlFor="year-of-study-select">
              <BookOpen className="h-4 w-4 text-muted-foreground" />
              Year of Study
            </FieldLabel>
            <Select
              value={yearOfStudy}
              onValueChange={(value) => onChange({ yearOfStudy: value })}
              disabled={disabled}
            >
              <SelectTrigger id="year-of-study-select">
                <SelectValue placeholder="Select year of study" />
              </SelectTrigger>
              <SelectContent>
                {YEARS_OF_STUDY.map((year) => (
                  <SelectItem key={year} value={year}>
                    {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel htmlFor="year-of-Phase-select">
              <BookOpen className="h-4 w-4 text-muted-foreground" />
              Project Phase
            </FieldLabel>
            <Select
              value={phase}
              onValueChange={(value) => onChange({ phase: value })}
              disabled={disabled}
            >
              <SelectTrigger id="year-of-Phase-select">
                <SelectValue placeholder="Select phase" />
              </SelectTrigger>
              <SelectContent>
                {PHASES.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </FieldGroup>
      </CardContent>
    </Card>
  );
}
