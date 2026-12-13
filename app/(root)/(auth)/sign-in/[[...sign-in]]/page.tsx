"use client";

import * as React from "react";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemSeparator,
  ItemTitle,
} from "@/components/ui/item";
import { Kbd } from "@/components/ui/kbd";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";

const DEMO_ACCOUNTS = [
  { label: "Admin", email: "admin@projecthub.edu", badge: "Full RBAC" },
  { label: "Principal", email: "principal@projecthub.edu", badge: "Institution" },
  { label: "HOD", email: "hod.cse@projecthub.edu", badge: "Department" },
  { label: "Coordinator", email: "coordinator.cse@projecthub.edu", badge: "Operations" },
  { label: "Faculty / Mentor", email: "faculty@projecthub.edu", badge: "Reviews" },
  { label: "Student", email: "student@projecthub.edu", badge: "Alpha Group" },
] as const;

function SignInContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<string>("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const result = await signIn("credentials", {
        email,
        password,
        role,
        redirect: false,
      });

      if (result?.error) {
        setError(result.code || "Invalid email or password.");
        setLoading(false);
        return;
      }

      router.push(callbackUrl);
      router.refresh();
    } catch {
      setError(
        "Unable to reach authentication service. Ensure FastAPI is running."
      );
      setLoading(false);
    }
  }

  function applyDemoAccount(demoEmail: string) {
    setEmail(demoEmail);
    setPassword("Password123!");
    setError(null);
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-5xl items-center justify-center px-4 py-10">
      <div className="grid w-full gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3 shadow-lg">
          <CardHeader className="space-y-1">
            <div className="flex items-center gap-2 text-primary">
              <ShieldCheck className="size-5" />
              <span className="text-xs font-semibold uppercase tracking-wider">
                NextAuth + FastAPI RBAC
              </span>
            </div>
            <CardTitle className="text-2xl font-bold">
              Sign in to ProjectHub
            </CardTitle>
            <CardDescription>
              Access your role-governed workspace (Admin, Principal,
              Faculty/Mentor, or Student Group).
            </CardDescription>
          </CardHeader>

          <CardContent>
            {error && (
              <Alert variant="destructive" className="mb-4">
                <AlertCircle className="size-4" />
                <AlertTitle>Authentication failed</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleSubmit}>
              <FieldGroup className="gap-4">
                <Field>
                  <FieldLabel htmlFor="email">Institutional Email</FieldLabel>
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@projecthub.edu"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="password">Password</FieldLabel>
                  <InputGroup>
                    <InputGroupInput
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      autoComplete="current-password"
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupButton
                        size="icon-xs"
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                        onClick={() => setShowPassword((prev) => !prev)}
                      >
                        {showPassword ? <EyeOff /> : <Eye />}
                      </InputGroupButton>
                    </InputGroupAddon>
                  </InputGroup>
                </Field>

                <Field>
                  <FieldLabel htmlFor="role">Role (if multiple)</FieldLabel>
                  <Select value={role} onValueChange={setRole}>
                    <SelectTrigger id="role">
                      <SelectValue placeholder="Use default role (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ADMIN">Admin</SelectItem>
                      <SelectItem value="PRINCIPAL">Principal</SelectItem>
                      <SelectItem value="HOD">HOD</SelectItem>
                      <SelectItem value="COORDINATOR">Coordinator</SelectItem>
                      <SelectItem value="FACULTY">Faculty/Mentor</SelectItem>
                      <SelectItem value="STUDENT">Student</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>

                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? (
                    <>
                      <Spinner className="mr-2 size-4" />
                      Signing in...
                    </>
                  ) : (
                    <>
                      Sign In
                      <ArrowRight className="ml-2 size-4" />
                    </>
                  )}
                </Button>
              </FieldGroup>
            </form>
          </CardContent>

          <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-sm text-muted-foreground">
            <span>Need a student group or mentor account?</span>
            <Link
              href="/sign-up"
              className="font-medium text-primary hover:underline"
            >
              Create account / Request access
            </Link>
          </CardFooter>
        </Card>

        <Card className="lg:col-span-2 bg-muted/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="size-4 text-primary" />
              Seeded RBAC Demo Accounts
            </CardTitle>
            <CardDescription>
              Click any role below to fill credentials (password:{" "}
              <Kbd>Password123!</Kbd>).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ItemGroup className="rounded-lg border bg-card">
              {DEMO_ACCOUNTS.map((account, idx) => (
                <React.Fragment key={account.email}>
                  <Item
                    size="sm"
                    asChild
                    className="cursor-pointer transition-colors hover:bg-accent/50"
                  >
                    <button
                      type="button"
                      className="w-full text-left"
                      onClick={() => applyDemoAccount(account.email)}
                    >
                      <ItemContent>
                        <ItemTitle className="text-sm">{account.label}</ItemTitle>
                        <ItemDescription className="text-xs">
                          {account.email}
                        </ItemDescription>
                      </ItemContent>
                      <ItemActions>
                        <Badge variant="outline">{account.badge}</Badge>
                      </ItemActions>
                    </button>
                  </Item>
                  {idx < DEMO_ACCOUNTS.length - 1 && <ItemSeparator />}
                </React.Fragment>
              ))}
            </ItemGroup>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <Spinner className="size-6 text-primary" />
        </div>
      }
    >
      <SignInContent />
    </Suspense>
  );
}
