"use client";

import * as React from "react";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  GitMerge,
  RefreshCw,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { FilePickerButton } from "@/components/ui/file-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { StatusBadge } from "@/components/dashboard/shared/status-badge";
import {
  cpmsApi,
  type AcademicYearDto,
  type UploadBatchDetailDto,
  type UploadBatchDto,
} from "@/lib/backend-client";

const STUDENT_TEMPLATE =
  "full_name,email,roll_number,department,class_name,semester,section,erp_id,admission_status\n" +
  "Aarav Sharma,aarav.erp@gmail.com,CSE-2026-101,CSE,Final Year,8,A,ERP-1001,REGULAR\n";

const FACULTY_TEMPLATE =
  "full_name,email,department,erp_id,designation,max_groups\n" +
  "Dr. Priya Nair,priya.nair@prakalp.edu,CSE,FAC-201,Associate Professor,4\n";

function downloadCsv(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ErpImportWorkflowPanel({
  academicYears = [],
  onImported,
}: {
  academicYears?: AcademicYearDto[];
  onImported?: () => void | Promise<void>;
}) {
  const [importType, setImportType] = useState<"STUDENT" | "FACULTY">("STUDENT");
  const [academicYearId, setAcademicYearId] = useState<string>("NONE");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const [activeBatch, setActiveBatch] = useState<UploadBatchDetailDto | null>(null);
  const [batches, setBatches] = useState<UploadBatchDto[]>([]);

  const loadBatches = useCallback(async () => {
    try {
      const list = await cpmsApi.listImportBatches();
      setBatches(list);
    } catch {
      // ignore initial permission errors if not admin
    }
  }, []);

  useEffect(() => {
    void loadBatches();
  }, [loadBatches]);

  async function handlePreview(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      toast.error("Please select a .csv ERP export file.");
      return;
    }
    setUploading(true);
    try {
      const form = new FormData();
      form.append("import_type", importType);
      if (academicYearId !== "NONE") {
        form.append("academic_year_id", academicYearId);
      }
      form.append("file", file);
      const detail = await cpmsApi.previewErpImport(form);
      setActiveBatch(detail);
      toast.success(
        `Preview ready: ${detail.valid_rows} new, ${detail.duplicate_rows} duplicates, ${detail.invalid_rows} errors.`
      );
      await loadBatches();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to parse ERP file.");
    } finally {
      setUploading(false);
    }
  }

  async function handleResolveDuplicate(
    candidateId: string,
    action: "MERGE" | "SKIP" | "CREATE_NEW"
  ) {
    if (!activeBatch) return;
    setResolvingId(candidateId);
    try {
      await cpmsApi.resolveDuplicate(candidateId, {
        action,
        note: `Resolved by Admin as ${action}`,
      });
      const updated = await cpmsApi.getImportBatch(activeBatch.id);
      setActiveBatch(updated);
      toast.success(`Duplicate marked as ${action}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to resolve duplicate.");
    } finally {
      setResolvingId(null);
    }
  }

  async function handleConfirm() {
    if (!activeBatch) return;
    setConfirming(true);
    try {
      const done = await cpmsApi.confirmImportBatch(activeBatch.id);
      toast.success(
        `Import completed: ${done.inserted_rows} inserted, ${done.updated_rows} updated.`
      );
      const refreshed = await cpmsApi.getImportBatch(activeBatch.id);
      setActiveBatch(refreshed);
      await loadBatches();
      await onImported?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to confirm import.");
    } finally {
      setConfirming(false);
    }
  }

  const pendingDuplicates =
    activeBatch?.duplicates.filter((d) => d.resolution_status === "PENDING") ?? [];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <FileSpreadsheet className="size-5 text-primary" />
              ERP Student & Faculty Data Import
            </CardTitle>
            <CardDescription>
              Upload ERP-exported CSV files, inspect row validation and non-name-only duplicate matches, and confirm database commit.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => downloadCsv("erp_student_template.csv", STUDENT_TEMPLATE)}
            >
              <Download className="mr-1.5 size-3.5" />
              Student CSV Template
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => downloadCsv("erp_faculty_template.csv", FACULTY_TEMPLATE)}
            >
              <Download className="mr-1.5 size-3.5" />
              Faculty CSV Template
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePreview} className="grid gap-4 md:grid-cols-4">
            <Field>
              <FieldLabel>Import Type</FieldLabel>
              <Select
                value={importType}
                onValueChange={(v) => setImportType(v as "STUDENT" | "FACULTY")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="STUDENT">Student Records</SelectItem>
                  <SelectItem value="FACULTY">Faculty Records</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel>Academic Year</FieldLabel>
              <Select value={academicYearId} onValueChange={setAcademicYearId}>
                <SelectTrigger>
                  <SelectValue placeholder="Optional session" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">Default / In File</SelectItem>
                  {academicYears.map((y) => (
                    <SelectItem key={y.id} value={y.id}>
                      {y.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel>ERP CSV File</FieldLabel>
              <FilePickerButton
                accept=".csv"
                fileName={file?.name}
                fileSize={file?.size}
                onFileSelect={setFile}
              />
            </Field>
            <div className="flex items-end">
              <Button type="submit" disabled={uploading} className="w-full">
                <Upload className="mr-1.5 size-4" />
                {uploading ? "Validating..." : "Upload & Preview"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {activeBatch && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                Batch Preview: {activeBatch.file_name}
                <StatusBadge status={activeBatch.status} />
              </CardTitle>
              <CardDescription>
                Total: {activeBatch.total_rows} · Valid New: {activeBatch.valid_rows} · Duplicates: {activeBatch.duplicate_rows} · Errors: {activeBatch.invalid_rows}
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              {activeBatch.errors.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  asChild
                >
                  <a href={`/api/backend/admin/imports/batches/${activeBatch.id}/errors-csv`}>
                    <Download className="mr-1.5 size-3.5" />
                    Error CSV
                  </a>
                </Button>
              )}
              {activeBatch.status !== "COMPLETED" && (
                <Button
                  type="button"
                  disabled={confirming || pendingDuplicates.length > 0}
                  onClick={handleConfirm}
                >
                  <CheckCircle2 className="mr-1.5 size-4" />
                  {confirming
                    ? "Committing..."
                    : pendingDuplicates.length > 0
                      ? `Resolve ${pendingDuplicates.length} Duplicates First`
                      : "Confirm & Commit to Database"}
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue={activeBatch.duplicates.length > 0 ? "duplicates" : "preview"}>
              <TabsList>
                <TabsTrigger value="preview">
                  Preview ({activeBatch.preview_rows.length})
                </TabsTrigger>
                <TabsTrigger value="duplicates">
                  Duplicates ({activeBatch.duplicates.length})
                </TabsTrigger>
                <TabsTrigger value="errors">
                  Errors ({activeBatch.errors.length})
                </TabsTrigger>
              </TabsList>

              <TabsContent value="preview" className="mt-4">
                <div className="overflow-x-auto rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Row</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Full Name</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Department / Roll</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {activeBatch.preview_rows.slice(0, 50).map((r, i) => (
                        <TableRow key={i}>
                          <TableCell>{String(r.row_number ?? i + 1)}</TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                r.status === "NEW"
                                  ? "default"
                                  : r.status === "INVALID"
                                    ? "destructive"
                                    : "secondary"
                              }
                            >
                              {String(r.status)}
                            </Badge>
                          </TableCell>
                          <TableCell>{String(r.full_name ?? "—")}</TableCell>
                          <TableCell>{String(r.email ?? "—")}</TableCell>
                          <TableCell>
                            {String(r.department ?? "—")} {r.roll_number ? `· ${String(r.roll_number)}` : ""}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>

              <TabsContent value="duplicates" className="mt-4 space-y-3">
                {activeBatch.duplicates.length === 0 ? (
                  <EmptyState
                    icon={GitMerge}
                    title="No duplicate candidates"
                    description="All valid rows are unique by email, roll number, and name."
                  />
                ) : (
                  activeBatch.duplicates.map((dup) => (
                    <div
                      key={dup.id}
                      className="flex flex-col gap-3 rounded-lg border p-4 md:flex-row md:items-center md:justify-between"
                    >
                      <div className="space-y-1 text-sm">
                        <div className="flex items-center gap-2 font-medium">
                          <span>Row #{dup.row_number}</span>
                          <Badge variant="outline">{dup.resolution_status}</Badge>
                        </div>
                        <p className="text-muted-foreground">
                          Match: {dup.match_reasons.join(", ")}
                        </p>
                        <div className="grid gap-2 pt-1 text-xs md:grid-cols-2">
                          <div className="rounded bg-muted/50 p-2">
                            <span className="font-semibold">Existing:</span>{" "}
                            {dup.existing_name} ({dup.existing_email})
                            {dup.existing_roll_number ? ` · ${dup.existing_roll_number}` : ""}
                          </div>
                          <div className="rounded bg-muted/50 p-2">
                            <span className="font-semibold">Incoming:</span>{" "}
                            {String(dup.incoming_data.full_name ?? "")} (
                            {String(dup.incoming_data.email ?? "")})
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={resolvingId === dup.id || activeBatch.status === "COMPLETED"}
                          onClick={() => handleResolveDuplicate(dup.id, "MERGE")}
                        >
                          Merge
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={resolvingId === dup.id || activeBatch.status === "COMPLETED"}
                          onClick={() => handleResolveDuplicate(dup.id, "CREATE_NEW")}
                        >
                          Create New
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={resolvingId === dup.id || activeBatch.status === "COMPLETED"}
                          onClick={() => handleResolveDuplicate(dup.id, "SKIP")}
                        >
                          Skip
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </TabsContent>

              <TabsContent value="errors" className="mt-4">
                {activeBatch.errors.length === 0 ? (
                  <EmptyState
                    icon={CheckCircle2}
                    title="No validation errors"
                    description="Every row passed schema and reference validation."
                  />
                ) : (
                  <div className="overflow-x-auto rounded-lg border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Row</TableHead>
                          <TableHead>Field</TableHead>
                          <TableHead>Error</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {activeBatch.errors.map((err) => (
                          <TableRow key={err.id}>
                            <TableCell>{err.row_number}</TableCell>
                            <TableCell>{err.field_name ?? "—"}</TableCell>
                            <TableCell className="text-destructive">
                              <AlertTriangle className="mr-1.5 inline size-3.5" />
                              {err.error_message}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">Import History</CardTitle>
            <CardDescription>Recent ERP upload batches and commit counts.</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => void loadBatches()}>
            <RefreshCw className="mr-1.5 size-3.5" />
            Refresh
          </Button>
        </CardHeader>
        <CardContent>
          {batches.length === 0 ? (
            <EmptyState
              icon={FileSpreadsheet}
              title="No import batches yet"
              description="Upload a Student or Faculty CSV file above to begin."
            />
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>File</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Inserted</TableHead>
                    <TableHead>Updated</TableHead>
                    <TableHead>Errors</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {batches.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell className="font-medium">{b.file_name}</TableCell>
                      <TableCell>{b.import_type}</TableCell>
                      <TableCell>
                        <StatusBadge status={b.status} />
                      </TableCell>
                      <TableCell>{b.total_rows}</TableCell>
                      <TableCell>{b.inserted_rows}</TableCell>
                      <TableCell>{b.updated_rows}</TableCell>
                      <TableCell>{b.invalid_rows}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={async () => {
                            const detail = await cpmsApi.getImportBatch(b.id);
                            setActiveBatch(detail);
                          }}
                        >
                          Inspect
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
