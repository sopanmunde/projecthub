import "next-auth";
import "next-auth/jwt";
import type { DefaultSession } from "next-auth";
import type { AccountStatus, UserRole } from "@/lib/rbac";

declare module "next-auth" {
  interface User {
    id: string;
    email: string;
    name: string;
    role: UserRole;
    roles: UserRole[];
    status: AccountStatus;
    accessToken: string;
    departmentId?: string | null;
    department?: string | null;
    groupId?: string | null;
    groupName?: string | null;
  }

  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      role: UserRole;
      roles: UserRole[];
      status: AccountStatus;
      departmentId?: string | null;
      department?: string | null;
      groupId?: string | null;
      groupName?: string | null;
    } & DefaultSession["user"];
    accessToken: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: UserRole;
    roles: UserRole[];
    status: AccountStatus;
    accessToken: string;
    departmentId?: string | null;
    department?: string | null;
    groupId?: string | null;
    groupName?: string | null;
  }
}
