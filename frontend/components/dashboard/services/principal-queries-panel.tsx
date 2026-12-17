"use client";

import * as React from "react";
import { useCallback, useEffect, useState } from "react";
import { MessageSquare, Send } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import {
  cpmsApi,
  type DepartmentDto,
  type PrincipalQueryDto,
} from "@/lib/backend-client";

export function PrincipalQueriesPanel({
  canCreate = false,
  departments = [],
}: {
  canCreate?: boolean;
  departments?: DepartmentDto[];
}) {
  const [queries, setQueries] = useState<PrincipalQueryDto[]>([]);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [departmentId, setDepartmentId] = useState("ALL");
  const [sending, setSending] = useState(false);

  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyingId, setReplyingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const list = await cpmsApi.listPrincipalQueries();
      setQueries(list);
    } catch {
      // ignore if user lacks permission
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) {
      toast.error("Subject and message are required.");
      return;
    }
    setSending(true);
    try {
      await cpmsApi.createPrincipalQuery({
        subject: subject.trim(),
        message: message.trim(),
        department_id: departmentId !== "ALL" ? departmentId : undefined,
      });
      setSubject("");
      setMessage("");
      toast.success("Remark / query sent.");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send query.");
    } finally {
      setSending(false);
    }
  }

  async function handleRespond(queryId: string) {
    const text = (replyDrafts[queryId] ?? "").trim();
    if (!text) {
      toast.error("Please enter a response.");
      return;
    }
    setReplyingId(queryId);
    try {
      await cpmsApi.respondPrincipalQuery(queryId, text);
      setReplyDrafts((prev) => ({ ...prev, [queryId]: "" }));
      toast.success("Response submitted to Principal.");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit response.");
    } finally {
      setReplyingId(null);
    }
  }

  return (
    <div className="space-y-4">
      {canCreate && (
        <div className="space-y-3">
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold tracking-tight">
              <MessageSquare className="size-4 text-primary" />
              Send Principal Remark or Information Query
            </h3>
            <p className="text-xs text-muted-foreground">
              Request updates or clarification from Coordinators, HODs, or Faculty without modifying academic approvals.
            </p>
          </div>
          <Card className="shadow-xs">
            <CardContent className="pt-5">
            <form onSubmit={handleCreate} className="space-y-3">
              <div className="grid gap-3 md:grid-cols-2">
                <Field>
                  <FieldLabel>Subject</FieldLabel>
                  <Input
                    placeholder="e.g., Pending Review Round 1 Progress"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel>Target Department (Optional)</FieldLabel>
                  <Select value={departmentId} onValueChange={setDepartmentId}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All / General</SelectItem>
                      {departments.map((d) => (
                        <SelectItem key={d.id} value={d.id}>
                          {d.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              <Field>
                <FieldLabel>Remark / Query</FieldLabel>
                <Textarea
                  rows={3}
                  placeholder="Write your query or observation for the department Coordinator / Faculty..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </Field>
              <Button type="submit" disabled={sending}>
                <Send className="mr-1.5 size-4" />
                {sending ? "Sending..." : "Send Query"}
              </Button>
            </form>
          </CardContent>
          </Card>
        </div>
      )}

      <div className="space-y-3">
        <div>
          <h3 className="text-base font-semibold tracking-tight">Principal Remarks &amp; Queries</h3>
          <p className="text-xs text-muted-foreground">
            {canCreate
              ? "Track submitted queries and department responses."
              : "Respond to institutional queries raised by the Principal."}
          </p>
        </div>
        <Card className="shadow-xs">
          <CardContent className="space-y-3 pt-5">
          {queries.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title="No queries yet"
              description="Principal remarks and department responses will appear here."
            />
          ) : (
            queries.map((q) => (
              <div key={q.id} className="space-y-2 rounded-lg border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-medium">{q.subject}</div>
                  <div className="flex items-center gap-2">
                    {q.department_name && (
                      <Badge variant="outline">{q.department_name}</Badge>
                    )}
                    <Badge variant={q.status === "RESPONDED" ? "default" : "secondary"}>
                      {q.status}
                    </Badge>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground">{q.message}</p>
                {q.response ? (
                  <div className="rounded-md bg-muted/60 p-3 text-sm">
                    <span className="font-semibold">
                      Response ({q.responded_by_name ?? "Department"}):
                    </span>{" "}
                    {q.response}
                  </div>
                ) : !canCreate ? (
                  <div className="flex flex-col gap-2 pt-2 sm:flex-row">
                    <Input
                      placeholder="Write your response to Principal..."
                      value={replyDrafts[q.id] ?? ""}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                      }
                    />
                    <Button
                      size="sm"
                      disabled={replyingId === q.id}
                      onClick={() => void handleRespond(q.id)}
                    >
                      {replyingId === q.id ? "Sending..." : "Submit Response"}
                    </Button>
                  </div>
                ) : null}
              </div>
            ))
          )}
        </CardContent>
        </Card>
      </div>
    </div>
  );
}
