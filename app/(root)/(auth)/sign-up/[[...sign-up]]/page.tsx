"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { AlertCircle, CheckCircle2, Loader2, ShieldPlus, Users } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const COLLEGES = [
  "PES College of Engineering, Chhatrapati Sambhajinagar",
  "Govt. College of Engineering, Chhatrapati Sambhajinagar",
  "PES College of Polytechnic, Chhatrapati Sambhajinagar",
];

const DEPARTMENTS = [
  "Computer Science & Engineering",
  "Artificial Intelligence",
  "Data Science",
  "Electronics & Computer Science",
  "Mechanical Engineering",
  "Civil Engineering",
  "Electrical Engineering",
];

function SignUpContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "staff" ? "staff" : "student";
  const initialStaffRole = searchParams.get("role") === "PRINCIPAL" ? "PRINCIPAL" : "FACULTY";

  const [activeTab, setActiveTab] = useState<"student" | "staff">(initialTab);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingSuccess, setPendingSuccess] = useState<string | null>(null);

  // Student form state
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [phone, setPhone] = useState("");
  const [college, setCollege] = useState(COLLEGES[0]);
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [groupMode, setGroupMode] = useState<"create" | "join" | "none">("create");
  const [groupName, setGroupName] = useState("");
  const [joinCode, setJoinCode] = useState("");

  // Staff access request state
  const [staffRole, setStaffRole] = useState<"FACULTY" | "PRINCIPAL">(initialStaffRole);
  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [staffCollege, setStaffCollege] = useState(COLLEGES[0]);
  const [staffDepartment, setStaffDepartment] = useState(DEPARTMENTS[0]);
  const [staffPhone, setStaffPhone] = useState("");

  async function handleStudentRegister(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPendingSuccess(null);
    setLoading(true);

    try {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          email,
          password,
          roll_no: rollNo || null,
          phone: phone || null,
          college,
          department,
          group_mode: groupMode,
          group_name: groupMode === "create" ? groupName : null,
          join_code: groupMode === "join" ? joinCode : null,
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
          college: staffCollege,
          department: staffDepartment,
          phone: staffPhone || null,
        }),
      });

      const data = (await response.json()) as { detail?: string; email?: string };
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
            Students can register and form project groups immediately. Faculty/Mentor and Principal
            accounts require Admin verification.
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
            <TabsList className="grid w-full grid-cols-2 mb-6">
              <TabsTrigger value="student">
                <Users className="mr-2 size-4" />
                Student & Group
              </TabsTrigger>
              <TabsTrigger value="staff">
                <ShieldPlus className="mr-2 size-4" />
                Faculty / Principal
              </TabsTrigger>
            </TabsList>

            <TabsContent value="student">
              <form onSubmit={handleStudentRegister} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="full-name">Full Name</Label>
                    <Input
                      id="full-name"
                      placeholder="Sopan Munde"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="roll-no">Roll Number</Label>
                    <Input
                      id="roll-no"
                      placeholder="CSE-2026-042"
                      value={rollNo}
                      onChange={(e) => setRollNo(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="student-email">Email</Label>
                    <Input
                      id="student-email"
                      type="email"
                      placeholder="student@projecthub.edu"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="student-phone">Contact No.</Label>
                    <Input
                      id="student-phone"
                      type="tel"
                      placeholder="+919876543210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>College</Label>
                    <Select value={college} onValueChange={setCollege}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {COLLEGES.map((item) => (
                          <SelectItem key={item} value={item}>
                            {item}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Department</Label>
                    <Select value={department} onValueChange={setDepartment}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {DEPARTMENTS.map((item) => (
                          <SelectItem key={item} value={item}>
                            {item}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="student-password">Password (min 8 chars)</Label>
                  <Input
                    id="student-password"
                    type="password"
                    minLength={8}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>

                <div className="rounded-lg border bg-muted/20 p-4 space-y-3">
                  <Label>Project Group Setup</Label>
                  <Select
                    value={groupMode}
                    onValueChange={(val) => setGroupMode(val as "create" | "join" | "none")}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="create">Create a new student group (Become leader)</SelectItem>
                      <SelectItem value="join">Join existing group with code</SelectItem>
                      <SelectItem value="none">Skip for now (setup inside dashboard)</SelectItem>
                    </SelectContent>
                  </Select>

                  {groupMode === "create" && (
                    <div className="space-y-1.5">
                      <Label htmlFor="group-name">Group Name</Label>
                      <Input
                        id="group-name"
                        placeholder="e.g. Neural Builders"
                        value={groupName}
                        onChange={(e) => setGroupName(e.target.value)}
                        required
                      />
                    </div>
                  )}

                  {groupMode === "join" && (
                    <div className="space-y-1.5">
                      <Label htmlFor="join-code">Group Join Code</Label>
                      <Input
                        id="join-code"
                        placeholder="e.g. GRP-ALPHA1"
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                        required
                      />
                    </div>
                  )}
                </div>

                <Button type="submit" className="w-full" disabled={loading}>
                  {loading && <Loader2 className="mr-2 size-4 animate-spin" />}
                  Register Student Account
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="staff">
              <form onSubmit={handleStaffRequest} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Requested Role</Label>
                    <Select
                      value={staffRole}
                      onValueChange={(val) => setStaffRole(val as "FACULTY" | "PRINCIPAL")}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="FACULTY">Faculty / Mentor</SelectItem>
                        <SelectItem value="PRINCIPAL">Principal</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="staff-name">Full Name</Label>
                    <Input
                      id="staff-name"
                      placeholder="Dr. Ananya Kulkarni"
                      value={staffName}
                      onChange={(e) => setStaffName(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="staff-email">Institutional Email</Label>
                    <Input
                      id="staff-email"
                      type="email"
                      placeholder="faculty@projecthub.edu"
                      value={staffEmail}
                      onChange={(e) => setStaffEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="staff-phone">Contact No.</Label>
                    <Input
                      id="staff-phone"
                      type="tel"
                      placeholder="+919876543210"
                      value={staffPhone}
                      onChange={(e) => setStaffPhone(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>College</Label>
                    <Select value={staffCollege} onValueChange={setStaffCollege}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {COLLEGES.map((item) => (
                          <SelectItem key={item} value={item}>
                            {item}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Department</Label>
                    <Select value={staffDepartment} onValueChange={setStaffDepartment}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {DEPARTMENTS.map((item) => (
                          <SelectItem key={item} value={item}>
                            {item}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="staff-password">Password (min 8 chars)</Label>
                  <Input
                    id="staff-password"
                    type="password"
                    minLength={8}
                    placeholder="••••••••"
                    value={staffPassword}
                    onChange={(e) => setStaffPassword(e.target.value)}
                    required
                  />
                </div>

                <Button type="submit" className="w-full" disabled={loading}>
                  {loading && <Loader2 className="mr-2 size-4 animate-spin" />}
                  Submit Approval Request
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>

        <CardFooter className="flex justify-between border-t pt-4 text-sm text-muted-foreground">
          <span>Already have an active account?</span>
          <Link href="/sign-in" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}

export default function SignUpPage() {
  return (
    <Suspense fallback={<div className="flex min-h-[60vh] items-center justify-center"><Loader2 className="size-6 animate-spin text-primary" /></div>}>
      <SignUpContent />
    </Suspense>
  );
}
