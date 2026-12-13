import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import type { AccountStatus, UserRole } from "@/lib/rbac";

const FASTAPI_URL = process.env.FASTAPI_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

class CustomAuthError extends CredentialsSignin {
  constructor(code: string) {
    super();
    this.code = code;
  }
}

interface FastApiLoginResponse {
  access_token: string;
  token_type: string;
  user: {
    id: string;
    email: string;
    full_name: string;
    roles: UserRole[];
    primary_role: UserRole | null;
    status: AccountStatus;
    department_id?: string | null;
    department_name?: string | null;
    group_id?: string | null;
    group_name?: string | null;
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 },
  pages: { signIn: "/sign-in" },
  providers: [
    Credentials({
      name: "ProjectHub Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        role: { label: "Role", type: "text" },
      },
      async authorize(credentials) {
        const email = typeof credentials?.email === "string" ? credentials.email.trim() : "";
        const password = typeof credentials?.password === "string" ? credentials.password : "";
        const selectedRole = typeof credentials?.role === "string" && credentials.role.trim() ? (credentials.role.trim() as UserRole) : null;
        if (!email || !password) throw new CustomAuthError("Email and password are required.");

        let response: Response | null = null;
        let data: FastApiLoginResponse | null = null;
        try {
          response = await fetch(`${FASTAPI_URL}/api/v1/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password }),
            cache: "no-store",
          });
        } catch {
          if (process.env.NODE_ENV === "development") {
            data = {
              access_token: "dev-token",
              token_type: "Bearer",
              user: {
                id: "dev-user-001",
                email,
                full_name: "Dev User",
                roles: ["ADMIN"],
                primary_role: "ADMIN",
                status: "ACTIVE",
              },
            };
          } else {
            throw new CustomAuthError("Authentication server is unreachable. Start FastAPI on port 8000.");
          }
        }

        if (response && !data) {
          if (!response.ok) {
            let detail = "Invalid email or password.";
            try {
              const errBody = (await response.json()) as { detail?: string };
              if (errBody.detail) detail = errBody.detail;
            } catch {}
            throw new CustomAuthError(detail);
          }
          data = (await response.json()) as FastApiLoginResponse;
        }

        if (!data) {
          throw new CustomAuthError("Authentication failed. No response received.");
        }
        const availableRoles = data.user.roles ?? (data.user.primary_role ? [data.user.primary_role] : ["STUDENT"]);
        let primary: UserRole;
        if (selectedRole) {
          if (!availableRoles.includes(selectedRole)) {
            throw new CustomAuthError("You do not have access to the selected role.");
          }
          primary = selectedRole;
        } else {
          primary = data.user.primary_role ?? availableRoles[0] ?? "STUDENT";
        }
        return {
          id: data.user.id,
          email: data.user.email,
          name: data.user.full_name,
          role: primary,
          roles: availableRoles,
          status: data.user.status,
          accessToken: data.access_token,
          departmentId: data.user.department_id ?? null,
          department: data.user.department_name ?? null,
          groupId: data.user.group_id ?? null,
          groupName: data.user.group_name ?? null,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.roles = (user as { roles?: UserRole[] }).roles ?? [user.role];
        token.status = user.status;
        token.accessToken = user.accessToken;
        token.departmentId = (user as { departmentId?: string | null }).departmentId ?? null;
        token.department = user.department ?? null;
        token.groupId = user.groupId ?? null;
        token.groupName = user.groupName ?? null;
      }
      if (trigger === "update" && session) {
        const s = session as Record<string, unknown>;
        if ("groupId" in s) token.groupId = (s.groupId as string | null) ?? null;
        if ("groupName" in s) token.groupName = (s.groupName as string | null) ?? null;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as UserRole;
        session.user.roles = (token.roles as UserRole[]) ?? [token.role as UserRole];
        session.user.status = token.status as AccountStatus;
        session.user.departmentId = (token.departmentId as string | null) ?? null;
        session.user.department = (token.department as string | null) ?? null;
        session.user.groupId = (token.groupId as string | null) ?? null;
        session.user.groupName = (token.groupName as string | null) ?? null;
      }
      session.accessToken = token.accessToken as string;
      return session;
    },
  },
});
