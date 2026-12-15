"use client";

import * as React from "react";
import { GraduationCap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { registrationApi, type DepartmentDto, type StudentProfileDto } from "@/lib/backend-client";

export function StudentAcademicProfileCard() {
  const [profile, setProfile] = React.useState<StudentProfileDto | null>(null);
  const [departments, setDepartments] = React.useState<DepartmentDto[]>([]);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    void Promise.all([
      registrationApi.getProfile().then(setProfile),
      fetch("/api/departments").then((r) => (r.ok ? r.json() : [])).then(setDepartments),
    ]).catch(() => {});
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    try {
      const updated = await registrationApi.updateProfile({
        full_name: profile.full_name,
        phone: profile.phone,
        college_name: profile.college_name,
        department_id: profile.department_id,
        roll_number: profile.roll_number,
        class_name: profile.class_name,
        semester: profile.semester,
        section: profile.section,
      });
      setProfile(updated);
      toast.success("Academic profile updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  }

  if (!profile) return null;

  return (
    <Card className="shadow-xs">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <GraduationCap className="size-5 text-primary" />
          Academic Profile
        </CardTitle>
        <CardDescription>Verified institutional student details stored in PostgreSQL</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel className="text-xs">College Name</FieldLabel>
              <Input
                value={profile.college_name}
                onChange={(e) => setProfile({ ...profile, college_name: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel className="text-xs">Department</FieldLabel>
              <Select
                value={profile.department_id ?? ""}
                onValueChange={(v) => setProfile({ ...profile, department_id: v })}
              >
                <SelectTrigger><SelectValue placeholder="Select Department" /></SelectTrigger>
                <SelectContent>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>{d.name} ({d.code})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel className="text-xs">Student Name</FieldLabel>
              <Input
                value={profile.full_name}
                onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel className="text-xs">Roll Number</FieldLabel>
              <Input
                value={profile.roll_number}
                onChange={(e) => setProfile({ ...profile, roll_number: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel className="text-xs">Class</FieldLabel>
              <Select
                value={profile.class_name ?? "Final Year"}
                onValueChange={(v) => setProfile({ ...profile, class_name: v })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["First Year", "Second Year", "Third Year", "Final Year"].map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel className="text-xs">Semester</FieldLabel>
              <Select
                value={profile.semester ?? "8"}
                onValueChange={(v) => setProfile({ ...profile, semester: v })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["1", "2", "3", "4", "5", "6", "7", "8"].map((s) => (
                    <SelectItem key={s} value={s}>Semester {s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <Button type="submit" disabled={saving}>
            {saving && <Spinner className="mr-1.5 size-3.5" />}
            Save Academic Profile
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
