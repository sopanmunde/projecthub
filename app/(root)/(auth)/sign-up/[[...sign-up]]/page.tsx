"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  ShieldPlus,
  Users,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiFetch, type DepartmentDto } from "@/lib/backend-client";

function SignUpContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "staff" ? "staff" : "student";
  const initialStaffRole =
    searchParams.get("role") === "PRINCIPAL" ? "PRINCIPAL" : "FACULTY";

  const [activeTab, setActiveTab] = useState<"student" | "staff">(initialTab);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingSuccess, setPendingSuccess] = useState<string | null>(null);
  const [departments, setDepartments] = useState<DepartmentDto[]>([]);
  const [showStudentPwd, setShowStudentPwd] = useState(false);
  const [showStaffPwd, setShowStaffPwd] = useState(false);

  // Student form state
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [phone, setPhone] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [groupMode, setGroupMode] = useState<"create" | "join" | "none">(
    "create"
  );
  const [groupName, setGroupName] = useState("");
  const [joinCode, setJoinCode] = useState("");

  // Staff access request state
  const [staffRole, setStaffRole] = useState<"FACULTY" | "PRINCIPAL">(
    initialStaffRole
  );
  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [staffDepartmentId, setStaffDepartmentId] = useState("");
  const [staffPhone, setStaffPhone] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/departments", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : []))
      .then((data: DepartmentDto[]) => {
        if (!active) return;
        setDepartments(data);
        setDepartmentId((current) => current || data[0]?.id || "");
        setStaffDepartmentId((current) => current || data[0]?.id || "");
      })
      .catch(() => {
        if (active) setError("Unable to load departments from the backend.");
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleStudentRegister(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setError(null);
    setPendingSuccess(null);

    if (!departmentId) {
      setError("Select your department before registering.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          email,
          password,
          roll_number: rollNo || null,
          phone: phone || null,
          department_id: departmentId,
        }),
      });

      const data = (await response.json()) as { detail?: string };
      if (!response.ok) {
        setError(data.detail || "Registration failed.");
        setLoading(false);
        return;
      }

      const loginResult = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (loginResult?.error) {
        router.push("/sign-in");
        return;
      }

      if (groupMode === "create" && groupName.trim()) {
        try {
          await apiFetch("/groups", {
            method: "POST",
            body: JSON.stringify({ name: groupName.trim() }),
          });
        } catch {
          // Registration succeeded; group setup can be retried from the dashboard.
        }
      } else if (groupMode === "join" && joinCode.trim()) {
        try {
          await apiFetch("/groups/join", {
            method: "POST",
            body: JSON.stringify({ join_code: joinCode.trim().toUpperCase() }),
          });
        } catch {
          // Registration succeeded; group setup can be retried from the dashboard.
        }
      }

      router.push("/dashboard/student");
      router.refresh();
    } catch {
      setError("Failed to connect to registration service.");
      setLoading(false);
    }
  }

  async function handleStaffRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPendingSuccess(null);
    setLoading(true);

    try {
      const response = await fetch("/api/request-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: staffName,
          email: staffEmail,
          password: staffPassword,
          requested_role: staffRole,
          department_id: staffDepartmentId || null,
          phone: staffPhone || null,
        }),
      });

      const data = (await response.json()) as {
        detail?: string;
        email?: string;
      };
      if (!response.ok) {
        setError(data.detail || "Unable to submit access request.");
        setLoading(false);
        return;
      }

      setPendingSuccess(
        `Request submitted for ${data.email ?? staffEmail}. An Administrator must approve your ${
          staffRole === "PRINCIPAL" ? "Principal" : "Faculty / Mentor"
        } role before you can sign in.`
      );
      setLoading(false);
    } catch {
      setError("Failed to connect to access request service.");
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-2xl items-center justify-center px-4 py-10">
      <Card className="w-full shadow-lg">
        <CardHeader>
          <CardTitle className="text-2xl font-bold">Join ProjectHub</CardTitle>
          <CardDescription>
            Students can register and form project groups immediately.
            Faculty/Mentor and Principal accounts require Admin verification.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertCircle className="size-4" />
              <AlertTitle>Unable to complete request</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {pendingSuccess && (
            <Alert className="mb-4 border-emerald-500/40 bg-emerald-500/10">
              <CheckCircle2 className="size-4 text-emerald-600" />
              <AlertTitle>Pending Admin Approval</AlertTitle>
              <AlertDescription>{pendingSuccess}</AlertDescription>
            </Alert>
          )}

          <Tabs
            value={activeTab}
            onValueChange={(val) => {
              setActiveTab(val as "student" | "staff");
              setError(null);
            }}
          >
            <TabsList className="mb-6 grid w-full grid-cols-2">
              <TabsTrigger value="student">
                <Users className="mr-2 size-4" />
                Student &amp; Group
              </TabsTrigger>
              <TabsTrigger value="staff">
                <ShieldPlus className="mr-2 size-4" />
                Faculty / Principal
              </TabsTrigger>
            </TabsList>

            <TabsContent value="student">
              <form onSubmit={handleStudentRegister}>
                <FieldGroup className="gap-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="full-name">Full Name</FieldLabel>
                      <Input
                        id="full-name"
                        placeholder="Sopan Munde"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        required
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="roll-no">Roll Number</FieldLabel>
                      <Input
                        id="roll-no"
                        placeholder="CSE-2026-042"
                        value={rollNo}
                        onChange={(e) => setRollNo(e.target.value)}
                      />
                    </Field>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="student-email">Email</FieldLabel>
                      <Input
                        id="student-email"
                        type="email"
                        placeholder="student@projecthub.edu"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="student-phone">Contact No.</FieldLabel>
                      <Input
                        id="student-phone"
                        type="tel"
                        placeholder="+919876543210"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </Field>
                  </div>

                  <Field>
                    <FieldLabel>Department</FieldLabel>
                    <Select
                      value={departmentId}
                      onValueChange={setDepartmentId}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select department" />
                      </SelectTrigger>
                      <SelectContent>
                        {departments.map((dept) => (
                          <SelectItem key={dept.id} value={dept.id}>
                            {dept.name} ({dept.code})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="student-password">
                      Password (min 8 chars)
                    </FieldLabel>
                    <InputGroup>
                      <InputGroupInput
                        id="student-password"
                        type={showStudentPwd ? "text" : "password"}
                        minLength={8}
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                      <InputGroupAddon align="inline-end">
                        <InputGroupButton
                          size="icon-xs"
                          aria-label={
                            showStudentPwd ? "Hide password" : "Show password"
                          }
                          onClick={() => setShowStudentPwd((prev) => !prev)}
                        >
                          {showStudentPwd ? <EyeOff /> : <Eye />}
                        </InputGroupButton>
                      </InputGroupAddon>
                    </InputGroup>
                  </Field>

                  <div className="space-y-3 rounded-lg border bg-muted/20 p-4">
                    <FieldLabel>Project Group Setup</FieldLabel>
                    <RadioGroup
                      value={groupMode}
                      onValueChange={(val) =>
                        setGroupMode(val as "create" | "join" | "none")
                      }
                      className="gap-2"
                    >
                      <Field orientation="horizontal">
                        <RadioGroupItem value="create" id="mode-create" />
                        <FieldLabel
                          htmlFor="mode-create"
                          className="font-normal"
                        >
                          Create a new student group (Become leader)
                        </FieldLabel>
                      </Field>
                      <Field orientation="horizontal">
                        <RadioGroupItem value="join" id="mode-join" />
                        <FieldLabel htmlFor="mode-join" className="font-normal">
                          Join existing group with code
                        </FieldLabel>
                      </Field>
                      <Field orientation="horizontal">
                        <RadioGroupItem value="none" id="mode-none" />
                        <FieldLabel htmlFor="mode-none" className="font-normal">
                          Skip for now (setup inside dashboard)
                        </FieldLabel>
                      </Field>
                    </RadioGroup>

                    {groupMode === "create" && (
                      <Field>
                        <FieldLabel htmlFor="group-name">Group Name</FieldLabel>
                        <Input
                          id="group-name"
                          placeholder="e.g. Neural Builders"
                          value={groupName}
                          onChange={(e) => setGroupName(e.target.value)}
                          required
                        />
                      </Field>
                    )}

                    {groupMode === "join" && (
                      <Field>
                        <FieldLabel htmlFor="join-code">
                          Group Join Code
                        </FieldLabel>
                        <Input
                          id="join-code"
                          placeholder="e.g. GRP-ALPHA1"
                          value={joinCode}
                          onChange={(e) =>
                            setJoinCode(e.target.value.toUpperCase())
                          }
                          required
                        />
                      </Field>
                    )}
                  </div>

                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading && <Spinner className="mr-2 size-4" />}
                    Register Student Account
                  </Button>
                </FieldGroup>
              </form>
            </TabsContent>

            <TabsContent value="staff">
              <form onSubmit={handleStaffRequest}>
                <FieldGroup className="gap-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel>Requested Role</FieldLabel>
                      <Select
                        value={staffRole}
                        onValueChange={(val) =>
                          setStaffRole(val as "FACULTY" | "PRINCIPAL")
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="FACULTY">
                            Faculty / Mentor
                          </SelectItem>
                          <SelectItem value="PRINCIPAL">Principal</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="staff-name">Full Name</FieldLabel>
                      <Input
                        id="staff-name"
                        placeholder="Dr. Ananya Kulkarni"
                        value={staffName}
                        onChange={(e) => setStaffName(e.target.value)}
                        required
                      />
                    </Field>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="staff-email">
                        Institutional Email
                      </FieldLabel>
                      <Input
                        id="staff-email"
                        type="email"
                        placeholder="faculty@projecthub.edu"
                        value={staffEmail}
                        onChange={(e) => setStaffEmail(e.target.value)}
                        required
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="staff-phone">Contact No.</FieldLabel>
                      <Input
                        id="staff-phone"
                        type="tel"
                        placeholder="+919876543210"
                        value={staffPhone}
                        onChange={(e) => setStaffPhone(e.target.value)}
                      />
                    </Field>
                  </div>

                  <Field>
                    <FieldLabel>Department</FieldLabel>
                    <Select
                      value={staffDepartmentId}
                      onValueChange={setStaffDepartmentId}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select department" />
                      </SelectTrigger>
                      <SelectContent>
                        {departments.map((dept) => (
                          <SelectItem key={dept.id} value={dept.id}>
                            {dept.name} ({dept.code})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="staff-password">
                      Password (min 8 chars)
                    </FieldLabel>
                    <InputGroup>
                      <InputGroupInput
                        id="staff-password"
                        type={showStaffPwd ? "text" : "password"}
                        minLength={8}
                        placeholder="••••••••"
                        value={staffPassword}
                        onChange={(e) => setStaffPassword(e.target.value)}
                        required
                      />
                      <InputGroupAddon align="inline-end">
                        <InputGroupButton
                          size="icon-xs"
                          aria-label={
                            showStaffPwd ? "Hide password" : "Show password"
                          }
                          onClick={() => setShowStaffPwd((prev) => !prev)}
                        >
                          {showStaffPwd ? <EyeOff /> : <Eye />}
                        </InputGroupButton>
                      </InputGroupAddon>
                    </InputGroup>
                  </Field>

                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading && <Spinner className="mr-2 size-4" />}
                    Submit Approval Request
                  </Button>
                </FieldGroup>
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>

        <CardFooter className="flex justify-between border-t pt-4 text-sm text-muted-foreground">
          <span>Already have an active account?</span>
          <Link
            href="/sign-in"
            className="font-medium text-primary hover:underline"
          >
            Sign in
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}

export default function SignUpPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <Spinner className="size-6 text-primary" />
        </div>
      }
    >
      <SignUpContent />
    </Suspense>
  );
}
