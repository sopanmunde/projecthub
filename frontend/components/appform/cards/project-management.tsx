"use client";

import { useState } from "react";
import { FolderKanban, PlusCircle, XCircle } from "lucide-react";
import { toast } from "sonner";
import type { PlagiarismCheckAndAbstractImproverOutput } from "@/ai/flows/plagiarism-check-and-abstract-improver";
import {
  AddProjectForm,
  type ProjectFormValues,
} from "@/components/appform/forms/add-project-form";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import type { Project } from "@/types";
import { ProjectCard } from "./project-card";

const MAX_PROJECTS_PER_GROUP = 3;

interface ProjectManagementProps {
  projects: Project[];
  onAddProject: (
    data: ProjectFormValues &
      Partial<PlagiarismCheckAndAbstractImproverOutput> & {
        uploadedFileName?: string | null;
      }
  ) => Promise<void>;
  onUpdateProject: (id: string, data: Omit<Project, "id">) => Promise<void>;
  onRemoveProject: (id: string) => Promise<void>;
}

export function ProjectManagement({
  projects,
  onAddProject,
  onUpdateProject,
  onRemoveProject,
}: ProjectManagementProps) {
  const [showAddProjectForm, setShowAddProjectForm] = useState(false);

  const isProjectLimitReached = projects.length >= MAX_PROJECTS_PER_GROUP;

  async function handleAdd(
    data: ProjectFormValues &
      Partial<PlagiarismCheckAndAbstractImproverOutput> & {
        uploadedFileName?: string | null;
      }
  ) {
    try {
      await onAddProject(data);
      setShowAddProjectForm(false);
      toast.success(`"${data.title}" saved to PostgreSQL.`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save project."
      );
    }
  }

  async function handleUpdate(id: string, data: Omit<Project, "id">) {
    try {
      await onUpdateProject(id, data);
      toast.success(`"${data.title}" updated.`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to update project."
      );
    }
  }

  async function handleRemove(id: string) {
    try {
      await onRemoveProject(id);
      toast.success("Project removed.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to remove project."
      );
    }
  }

  return (
    <Card className="shadow-xs transition-all hover:border-primary/60">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-xl">
          <FolderKanban className="h-5 w-5 text-primary" />
          Project Proposals ({projects.length} / {MAX_PROJECTS_PER_GROUP})
        </CardTitle>
        <CardDescription>
          Add up to 3 project ideas, run Gemini AI originality analysis, and
          attach documentation.
        </CardDescription>
        <CardAction>
          <Button
            onClick={() => setShowAddProjectForm((prev) => !prev)}
            size="sm"
            variant={showAddProjectForm ? "outline" : "default"}
            disabled={isProjectLimitReached && !showAddProjectForm}
          >
            {showAddProjectForm ? (
              <XCircle className="mr-2 h-4 w-4" />
            ) : (
              <PlusCircle className="mr-2 h-4 w-4" />
            )}
            {showAddProjectForm
              ? "Cancel Adding Project"
              : isProjectLimitReached
                ? "Project Limit Reached"
                : "Add New Project"}
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent className="space-y-6">
        {showAddProjectForm && !isProjectLimitReached && (
          <Card className="border bg-secondary/10">
            <CardHeader>
              <CardTitle className="text-lg font-semibold">
                Enter New Project Details
              </CardTitle>
              <CardDescription>
                Provide the title and abstract for your project. Use the AI tool
                for originality checks.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <AddProjectForm
                onSubmit={handleAdd}
                onCancel={() => setShowAddProjectForm(false)}
              />
            </CardContent>
          </Card>
        )}

        {projects.length === 0 && !showAddProjectForm ? (
          <EmptyState
            title="No project proposals added yet"
            description='Click "Add New Project" above to draft your group proposal.'
            icon={FolderKanban}
            compact
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {projects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                onRemove={handleRemove}
                onUpdate={handleUpdate}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
