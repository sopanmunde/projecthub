"use client";

import * as React from "react";
import { Download, Eye, FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface PdfPreviewDialogProps {
  projectId: string;
  projectTitle: string;
  fileName?: string | null;
  fileSize?: number | null;
  triggerLabel?: string;
}

function formatBytes(bytes?: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function PdfPreviewDialog({
  projectId,
  projectTitle,
  fileName,
  fileSize,
  triggerLabel = "Preview PDF",
}: PdfPreviewDialogProps) {
  const [open, setOpen] = React.useState(false);
  const previewUrl = `/api/backend/projects/${projectId}/pdf`;
  const downloadUrl = `/api/backend/projects/${projectId}/pdf?download=true`;

  if (!fileName) {
    return (
      <Badge variant="outline" className="text-xs text-muted-foreground">
        No PDF uploaded
      </Badge>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="h-7 gap-1.5 text-xs">
          <Eye className="size-3.5" />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <FileText className="size-4 text-primary" />
            <span className="truncate">{projectTitle}</span>
          </DialogTitle>
          <DialogDescription className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span>
              {fileName} {fileSize ? `(${formatBytes(fileSize)})` : ""}
            </span>
            <Button size="sm" variant="outline" className="h-7 text-xs" asChild>
              <a href={downloadUrl} download={fileName}>
                <Download className="mr-1.5 size-3.5" />
                Download PDF
              </a>
            </Button>
          </DialogDescription>
        </DialogHeader>
        <div className="h-[70vh] w-full overflow-hidden rounded-lg border bg-muted/30">
          {open && (
            <iframe
              src={previewUrl}
              title={`PDF Preview - ${projectTitle}`}
              className="h-full w-full border-0"
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
