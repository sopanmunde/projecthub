"use client";

import * as React from "react";
import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, Send, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { cpmsApi, type MarksVisibilityDto } from "@/lib/backend-client";

export function MarksVisibilityPanel({
  mode,
  departmentId,
}: {
  mode: "ADMIN" | "HOD";
  departmentId?: string | null;
}) {
  const [rows, setRows] = useState<MarksVisibilityDto[]>([]);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    try {
      const list = await cpmsApi.listMarksVisibility();
      setRows(list);
    } catch {
      // ignore if permission not present
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleHodRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!note.trim()) {
      toast.error("Please enter a short note for Admin.");
      return;
    }
    setSubmitting(true);
    try {
      await cpmsApi.requestMarksVisibility({
        department_id: departmentId ?? undefined,
        note: note.trim(),
      });
      setNote("");
      toast.success("Marks visibility request sent to Admin.");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit request.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAdminToggle(row: MarksVisibilityDto, nextVal: boolean) {
    try {
      await cpmsApi.toggleMarksVisibility(row.id, nextVal);
      toast.success(nextVal ? "Marks are now visible to students." : "Marks hidden from students.");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update visibility.");
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <h3 className="flex items-center gap-2 text-base font-semibold tracking-tight">
          <ShieldCheck className="size-4 text-primary" />
          Student Marks Visibility Control
        </h3>
        <p className="text-xs text-muted-foreground">
          {mode === "HOD"
            ? "Marks remain hidden from students by default. Request Admin to publish department marks once evaluation is finalized."
            : "Control student marks visibility based on HOD requests."}
        </p>
      </div>

      <Card className="shadow-xs">
        <CardContent className="space-y-4 pt-5">
        {mode === "HOD" && (
          <form onSubmit={handleHodRequest} className="flex flex-col gap-2 sm:flex-row">
            <Input
              placeholder="Request note for Admin (e.g., Sem 8 CSE final marks verified)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <Button type="submit" disabled={submitting} className="shrink-0">
              <Send className="mr-1.5 size-4" />
              {submitting ? "Sending..." : "Request Marks Publication"}
            </Button>
          </form>
        )}

        {rows.length === 0 ? (
          <EmptyState
            icon={EyeOff}
            title="No visibility records yet"
            description="Marks remain hidden from students until an HOD submits a publication request and Admin enables visibility."
          />
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Department</TableHead>
                  <TableHead>HOD Request Note</TableHead>
                  <TableHead>Student Visibility</TableHead>
                  {mode === "ADMIN" && <TableHead className="text-right">Control</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">
                      {r.department_name ?? "All Departments"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {r.hod_request_note ?? "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={r.is_visible ? "default" : "secondary"}>
                        {r.is_visible ? (
                          <>
                            <Eye className="mr-1 size-3" /> Visible
                          </>
                        ) : (
                          <>
                            <EyeOff className="mr-1 size-3" /> Hidden
                          </>
                        )}
                      </Badge>
                    </TableCell>
                    {mode === "ADMIN" && (
                      <TableCell className="text-right">
                        <Switch
                          checked={r.is_visible}
                          onCheckedChange={(checked) => void handleAdminToggle(r, checked)}
                        />
                      </TableCell>
                    )}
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
