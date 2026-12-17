"use client";

import * as React from "react";
import { useRef } from "react";
import { FileCheck2, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface FilePickerButtonProps {
  accept?: string;
  fileName?: string | null;
  fileSize?: number | null;
  label?: string;
  disabled?: boolean;
  className?: string;
  onFileSelect: (file: File | null) => void;
}

export function FilePickerButton({
  accept,
  fileName,
  fileSize,
  label = "Choose File",
  disabled = false,
  className,
  onFileSelect,
}: FilePickerButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        disabled={disabled}
        className="sr-only"
        onChange={(e) => {
          onFileSelect(e.target.files?.[0] ?? null);
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className="h-9 gap-1.5 text-xs"
      >
        <Upload className="size-3.5" />
        {label}
      </Button>
      {fileName ? (
        <Badge variant="secondary" className="max-w-[220px] gap-1 truncate text-xs font-normal">
          <FileCheck2 className="size-3 shrink-0 text-emerald-500" />
          <span className="truncate">{fileName}</span>
          {typeof fileSize === "number" && (
            <span className="text-muted-foreground">({Math.round(fileSize / 1024)} KB)</span>
          )}
        </Badge>
      ) : (
        <span className="text-xs text-muted-foreground">No file selected</span>
      )}
    </div>
  );
}
