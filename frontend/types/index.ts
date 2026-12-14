import type { ProjectStatus } from "@/lib/rbac";

export interface Member {
  id: string;
  firstName: string;
  lastName: string;
  rollNo: string;
  email: string;
  contact: string;
  isLeader?: boolean;
}

export interface Project {
  id: string;
  title: string;
  abstract: string;
  originalityReport?: string;
  improvedAbstract?: string;
  uploadedFileName?: string;
  status?: ProjectStatus;
  reviewNotes?: string;
}
