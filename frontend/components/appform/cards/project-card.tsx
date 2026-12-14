"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle,
  Edit,
  ExternalLink,
  FileText,
  Lightbulb,
  Paperclip,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { PlagiarismCheckAndAbstractImproverOutput } from "@/ai/flows/plagiarism-check-and-abstract-improver";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  AddProjectForm,
  type ProjectFormValues,
} from "@/components/appform/forms/add-project-form";
import { ConfirmationDialogTrigger } from "@/components/dashboard/shared/confirmation-dialog";
import { StatusBadge } from "@/components/dashboard/shared/status-badge";
import type { Project } from "@/types";

interface ProjectCardProps {
  project: Project;
  onRemove: (id: string) => void;
  onUpdate: (id: string, data: Omit<Project, "id">) => void;
}

export function ProjectCard({
  project,
  onRemove,
  onUpdate,
}: ProjectCardProps) {
  const [isEditing, setIsEditing] = useState(false);

  const handleEditSubmit = (
    formData: ProjectFormValues &
      Partial<PlagiarismCheckAndAbstractImproverOutput> & {
        uploadedFileName?: string | null;
      }
  ) => {
    const updatedProjectData: Omit<Project, "id"> = {
      title: formData.title,
      abstract: formData.abstract,
      originalityReport: formData.originalityReport || project.originalityReport,
      improvedAbstract: formData.improvedAbstract || project.improvedAbstract,
      uploadedFileName:
        formData.uploadedFileName === null
          ? undefined
          : formData.uploadedFileName || project.uploadedFileName,
    };
    onUpdate(project.id, updatedProjectData);
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <Card className="border-2 border-primary shadow-md">
        <CardHeader>
          <CardTitle className="text-lg font-medium">
            Editing: {project.title}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <AddProjectForm
            initialData={{
              title: project.title,
              abstract: project.abstract,
              originalityReport: project.originalityReport,
              improvedAbstract: project.improvedAbstract,
              uploadedFileName: project.uploadedFileName,
            }}
            onSubmit={handleEditSubmit}
            onCancel={() => setIsEditing(false)}
            submitButtonText="Save Changes"
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="gap-4 py-5 shadow-xs transition-shadow hover:shadow-md">
      <CardHeader className="px-5">
        <CardTitle className="flex items-center gap-2 text-lg font-medium">
          <FileText className="h-5 w-5 shrink-0 text-primary" />
          <span className="truncate">{project.title}</span>
        </CardTitle>
        <CardDescription className="flex items-center gap-2 text-xs">
          <span>Project Overview</span>
          {project.status && <StatusBadge status={String(project.status)} />}
        </CardDescription>
        <CardAction>
          <ButtonGroup>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => setIsEditing(true)}
              aria-label="Edit project"
            >
              <Edit className="size-3.5 text-primary" />
            </Button>
            <ConfirmationDialogTrigger
              title="Remove Project Proposal?"
              description={`Delete "${project.title}" from your group's proposals?`}
              confirmLabel="Delete"
              destructive
              onConfirm={() => onRemove(project.id)}
            >
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Remove project"
              >
                <Trash2 className="size-3.5 text-destructive" />
              </Button>
            </ConfirmationDialogTrigger>
          </ButtonGroup>
        </CardAction>
      </CardHeader>

      <CardContent className="space-y-4 px-5">
        {project.uploadedFileName && (
          <div className="flex items-center text-xs text-muted-foreground">
            <Paperclip className="mr-2 h-3 w-3" />
            <span>Attached file:</span>
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                toast.info(
                  `Attached file: "${project.uploadedFileName}".`
                );
              }}
              className="ml-1 flex cursor-pointer items-center font-medium text-primary hover:underline"
            >
              {project.uploadedFileName}
              <ExternalLink className="ml-1 h-3 w-3" />
            </a>
          </div>
        )}

        <div>
          <h3 className="mb-1 flex items-center text-sm font-semibold text-foreground">
            <Lightbulb className="mr-1.5 h-4 w-4 text-primary" />
            Abstract
          </h3>
          <ScrollArea className="h-40 rounded-md border bg-secondary/5 p-3">
            <p className="whitespace-pre-wrap text-sm text-muted-foreground">
              {project.abstract}
            </p>
          </ScrollArea>
        </div>

        {(project.originalityReport || project.improvedAbstract) && (
          <Accordion type="single" collapsible className="w-full">
            <AccordionItem value="ai-analysis">
              <AccordionTrigger className="py-2 text-sm">
                <div className="flex items-center">
                  AI Analysis Results
                  <Badge variant="outline" className="ml-2">
                    View
                  </Badge>
                </div>
              </AccordionTrigger>
              <AccordionContent className="space-y-3 rounded-md bg-secondary/20 p-2">
                {project.originalityReport && (
                  <div>
                    <h4 className="mb-1 flex items-center text-xs font-semibold">
                      <AlertTriangle className="mr-1 h-3 w-3 text-amber-500" />
                      Originality Report
                    </h4>
                    <p className="max-h-32 overflow-y-auto whitespace-pre-wrap text-xs text-muted-foreground">
                      {project.originalityReport}
                    </p>
                  </div>
                )}
                {project.improvedAbstract && (
                  <div>
                    <h4 className="mb-1 flex items-center text-xs font-semibold">
                      <CheckCircle className="mr-1 h-3 w-3 text-emerald-500" />
                      Improved Abstract
                    </h4>
                    <p className="max-h-32 overflow-y-auto whitespace-pre-wrap text-xs text-muted-foreground">
                      {project.improvedAbstract}
                    </p>
                  </div>
                )}
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        )}
      </CardContent>
    </Card>
  );
}
