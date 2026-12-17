"use client";

import * as React from "react";
import { Settings } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { registrationApi, type ProposalSettingsPublicDto } from "@/lib/backend-client";

export function CoordinatorSettingsPanel() {
  const [cfg, setCfg] = React.useState<ProposalSettingsPublicDto | null>(null);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    void registrationApi.getSettings().then(setCfg).catch(() => {});
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!cfg) return;
    setSaving(true);
    try {
      const updated = await registrationApi.updateSettings(cfg);
      setCfg(updated);
      toast.success("Cycle proposal & PDF settings saved.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  if (!cfg) return <p className="text-xs text-muted-foreground">Loading cycle settings...</p>;

  return (
    <div className="space-y-3">
      <div>
        <h3 className="flex items-center gap-2 text-base font-semibold tracking-tight">
          <Settings className="size-4 text-primary" />
          Project Cycle &amp; Proposal Configuration
        </h3>
        <p className="text-xs text-muted-foreground">
          Configure required proposal count (1–3), maximum PDF upload size (150 KB or 200 KB), and post-submission editing window.
        </p>
      </div>

      <Card className="shadow-xs">
        <CardContent className="pt-5">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field>
              <FieldLabel className="text-xs">Minimum Proposals</FieldLabel>
              <Select value={String(cfg.min_proposals)} onValueChange={(v) => setCfg({ ...cfg, min_proposals: Number(v) })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1</SelectItem>
                  <SelectItem value="2">2</SelectItem>
                  <SelectItem value="3">3 (Default)</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel className="text-xs">Maximum Proposals</FieldLabel>
              <Select value={String(cfg.max_proposals)} onValueChange={(v) => setCfg({ ...cfg, max_proposals: Number(v) })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1</SelectItem>
                  <SelectItem value="2">2</SelectItem>
                  <SelectItem value="3">3 (Default)</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel className="text-xs">Max PDF Size</FieldLabel>
              <Select value={String(cfg.max_pdf_size_kb)} onValueChange={(v) => setCfg({ ...cfg, max_pdf_size_kb: Number(v) })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="150">150 KB</SelectItem>
                  <SelectItem value="200">200 KB (Default)</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel className="text-xs">Editing Window (Hours)</FieldLabel>
              <Input
                type="number"
                min={1}
                max={720}
                value={cfg.edit_window_hours}
                onChange={(e) => setCfg({ ...cfg, edit_window_hours: Number(e.target.value) || 48 })}
              />
            </Field>
          </div>
          <Button type="submit" disabled={saving}>
            {saving && <Spinner className="mr-1.5 size-3.5" />}
            Save Configuration
          </Button>
        </form>
      </CardContent>
      </Card>
    </div>
  );
}
