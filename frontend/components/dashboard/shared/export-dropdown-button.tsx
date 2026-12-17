"use client";

import * as React from "react";
import {
  ChevronDown,
  Download,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Printer,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type ExportFormat = "csv" | "excel" | "pdf" | "docs";

export interface ExportDataset {
  fileName: string;
  title: string;
  headers: string[];
  rows: (string | number)[][];
}

function escapeCsvCell(val: string | number): string {
  const s = String(val ?? "");
  return `"${s.replaceAll('"', '""')}"`;
}

function escapeHtml(val: string | number): string {
  return String(val ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function buildHtmlTable(title: string, headers: string[], rows: (string | number)[][]) {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; padding: 24px; color: #111; }
  h1 { font-size: 18px; margin-bottom: 4px; }
  p { font-size: 12px; color: #555; margin-bottom: 16px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { border: 1px solid #d4d4d8; padding: 8px 10px; text-align: left; }
  th { background: #f4f4f5; font-weight: 600; }
</style>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  <p>Exported on ${new Date().toLocaleString()}</p>
  <table>
    <thead><tr>${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead>
    <tbody>${rows
      .map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`)
      .join("")}</tbody>
  </table>
</body>
</html>`;
}

export function exportDataset(dataset: ExportDataset, format: ExportFormat) {
  const base = dataset.fileName.replace(/\.(csv|xls|xlsx|pdf|doc|docx)$/i, "");
  if (format === "csv") {
    const csv =
      dataset.headers.map(escapeCsvCell).join(",") +
      "\n" +
      dataset.rows.map((r) => r.map(escapeCsvCell).join(",")).join("\n");
    triggerDownload(`${base}.csv`, csv, "text/csv;charset=utf-8;");
    return;
  }
  const html = buildHtmlTable(dataset.title, dataset.headers, dataset.rows);
  if (format === "excel") {
    triggerDownload(`${base}.xls`, html, "application/vnd.ms-excel;charset=utf-8;");
    return;
  }
  if (format === "docs") {
    triggerDownload(`${base}.doc`, html, "application/msword;charset=utf-8;");
    return;
  }
  // PDF via clean print-ready popup
  const win = window.open("", "_blank", "width=900,height=700");
  if (win) {
    win.document.write(html);
    win.document.close();
    win.focus();
    win.print();
  }
}

export function ExportDropdownButton({
  dataset,
  onCustomExport,
  size = "sm",
  label = "Export",
}: {
  dataset?: ExportDataset;
  onCustomExport?: (format: ExportFormat) => void;
  size?: "sm" | "default";
  label?: string;
}) {
  function handleSelect(format: ExportFormat) {
    if (onCustomExport) {
      onCustomExport(format);
      return;
    }
    if (dataset) {
      exportDataset(dataset, format);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size={size} className="h-9 gap-1.5 text-xs">
          <Download className="size-3.5" />
          {label}
          <ChevronDown className="size-3.5 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="text-xs">Choose Export Format</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => handleSelect("excel")} className="flex items-center justify-between gap-2 text-xs">
          <span className="flex items-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-500">
              <FileSpreadsheet className="size-3.5" />
            </span>
            <span>Excel Spreadsheet</span>
          </span>
          <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-[10px] text-emerald-500">
            XLS
          </Badge>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleSelect("csv")} className="flex items-center justify-between gap-2 text-xs">
          <span className="flex items-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-md bg-sky-500/15 text-sky-500">
              <FileText className="size-3.5" />
            </span>
            <span>CSV Data</span>
          </span>
          <Badge variant="outline" className="border-sky-500/30 bg-sky-500/10 text-[10px] text-sky-500">
            CSV
          </Badge>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleSelect("pdf")} className="flex items-center justify-between gap-2 text-xs">
          <span className="flex items-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-md bg-rose-500/15 text-rose-500">
              <Printer className="size-3.5" />
            </span>
            <span>PDF Document</span>
          </span>
          <Badge variant="outline" className="border-rose-500/30 bg-rose-500/10 text-[10px] text-rose-500">
            PDF
          </Badge>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleSelect("docs")} className="flex items-center justify-between gap-2 text-xs">
          <span className="flex items-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-md bg-violet-500/15 text-violet-500">
              <FileCode2 className="size-3.5" />
            </span>
            <span>Word Document</span>
          </span>
          <Badge variant="outline" className="border-violet-500/30 bg-violet-500/10 text-[10px] text-violet-500">
            DOC
          </Badge>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
