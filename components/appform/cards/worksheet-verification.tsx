"use client";

import { CalendarDays, BookOpen } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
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
const YEARS_OF_STUDY = ["First Year", "Second Year", "Third Year", "Final Year"];
const PHASES = ["Phase I", "Phase II"];

export function WorksheetVerification({
  academicYear,
  yearOfStudy,
  phase,
  onChange,
  disabled = false,
}: WorksheetVerificationProps) {
  return (
    <Card className="mb-6 shadow-xs transition-all hover:border-primary/60">
      <CardHeader>
        <CardTitle className="text-xl flex items-center">
          <CalendarDays className="mr-2 h-5 w-5 text-primary" />
          Academic Information
        </CardTitle>
        <CardDescription>
          Select your academic year, year of study, and project phase.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 md:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="academic-year-select" className="font-medium">
            Academic Year
          </Label>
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
        </div>

        <div className="space-y-2">
          <Label htmlFor="year-of-study-select" className="font-medium flex items-center">
            <BookOpen className="mr-2 h-4 w-4 text-muted-foreground" />
            Year of Study
          </Label>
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
        </div>

        <div className="space-y-2">
          <Label htmlFor="year-of-Phase-select" className="font-medium flex items-center">
            <BookOpen className="mr-2 h-4 w-4 text-muted-foreground" />
            Project Phase
          </Label>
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
        </div>
      </CardContent>
    </Card>
  );
}
