"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { AlertCircle, ArrowRight, KeyRound, Loader2, ShieldCheck } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const DEMO_ACCOUNTS = [
  { label: "Admin", email: "admin@projecthub.edu", badge: "Full RBAC" },
  { label: "Principal", email: "principal@projecthub.edu", badge: "Institution" },
  { label: "Faculty / Mentor", email: "mentor@projecthub.edu", badge: "Reviews" },
  { label: "Student", email: "student@projecthub.edu", badge: "Alpha Group" },
] as const;

function SignInContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
      setError("Unable to reach authentication service. Ensure FastAPI is running.");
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
            <CardTitle className="text-2xl font-bold">Sign in to ProjectHub</CardTitle>
            <CardDescription>
              Access your role-governed workspace (Admin, Principal, Faculty/Mentor, or Student Group).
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

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Institutional Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@projecthub.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign In
                    <ArrowRight className="ml-2 size-4" />
                  </>
                )}
              </Button>
            </form>
          </CardContent>

          <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-sm text-muted-foreground">
            <span>Need a student group or mentor account?</span>
            <Link href="/sign-up" className="font-medium text-primary hover:underline">
              Create account / Request access
            </Link>
          </CardFooter>
        </Card>

        <Card className="lg:col-span-2 bg-muted/30">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <KeyRound className="size-4 text-primary" />
              Seeded RBAC Demo Accounts
            </CardTitle>
            <CardDescription>
              Click any role below to fill credentials (password: <code>Password123!</code>).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.email}
                type="button"
                onClick={() => applyDemoAccount(account.email)}
                className="flex w-full items-center justify-between rounded-lg border bg-card px-3.5 py-2.5 text-left transition-colors hover:border-primary hover:bg-accent/50"
              >
                <div>
                  <div className="text-sm font-medium">{account.label}</div>
                  <div className="text-xs text-muted-foreground">{account.email}</div>
                </div>
                <Badge variant="outline">{account.badge}</Badge>
              </button>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<div className="flex min-h-[60vh] items-center justify-center"><Loader2 className="size-6 animate-spin text-primary" /></div>}>
      <SignInContent />
    </Suspense>
  );
}
