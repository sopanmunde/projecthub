"use client";

import { useState } from "react";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

interface SubmissionSectionProps {
  hasMembers: boolean;
  hasProjects: boolean;
  allProjectsHaveFiles: boolean;
  pendingSubmitCount: number;
  onSubmitAll: () => Promise<void>;
}

export function SubmissionSection({
  hasMembers,
  hasProjects,
  allProjectsHaveFiles,
  pendingSubmitCount,
  onSubmitAll,
}: SubmissionSectionProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [submissionMessage, setSubmissionMessage] = useState("");

  async function handleSubmit() {
    if (!hasMembers || !hasProjects || !allProjectsHaveFiles || !isConfirmed) {
      toast.error("Please complete group members, project documents, and confirmation.");
      return;
    }

    setIsSubmitting(true);
    setSubmissionMessage("");
    try {
      await onSubmitAll();
      toast.success("All eligible project proposals have been submitted to your mentor!");
      setSubmissionMessage("Project proposals submitted to PostgreSQL for mentor review.");
      setIsConfirmed(false);
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Submission failed.";
      toast.error(msg);
      setSubmissionMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  }

  let guidanceMessage =
    "Confirm the details above to submit your draft proposals for Faculty/Mentor review.";
  if (!hasMembers) guidanceMessage = "Add at least one group member to enable submission.";
  else if (!hasProjects) guidanceMessage = "Add at least one project proposal to enable submission.";
  else if (!allProjectsHaveFiles)
    guidanceMessage = "Attach a document file name to each project proposal before submitting.";
  else if (pendingSubmitCount === 0)
    guidanceMessage = "All current project proposals are already submitted or reviewed.";
  else if (!isConfirmed) guidanceMessage = "Check the confirmation box to enable submission.";

  const canSubmit =
    !isSubmitting &&
    hasMembers &&
    hasProjects &&
    allProjectsHaveFiles &&
    pendingSubmitCount > 0 &&
    isConfirmed;

  return (
    <Card className="shadow-xs transition-all hover:border-primary/60">
      <CardHeader>
        <CardTitle className="text-xl flex items-center">
          <Send className="mr-2 h-5 w-5 text-primary" />
          Submit Your Work
        </CardTitle>
      </CardHeader>
      <CardContent className="text-center space-y-4">
        <div className="flex items-center justify-center space-x-2">
          <Checkbox
            id="confirmation-checkbox"
            checked={isConfirmed}
            onCheckedChange={(checked) => setIsConfirmed(checked === true)}
            aria-label="Confirm information is correct"
          />
          <Label htmlFor="confirmation-checkbox" className="text-sm font-medium leading-none">
            I confirm that the group and project information above is accurate.
          </Label>
        </div>

        <Button onClick={handleSubmit} disabled={!canSubmit} size="sm">
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Submitting...
            </>
          ) : (
            <>
              <Send className="mr-2 h-4 w-4" />
              Submit Proposals ({pendingSubmitCount})
            </>
          )}
        </Button>

        {submissionMessage && (
          <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
            {submissionMessage}
          </p>
        )}

        {!canSubmit && !isSubmitting && (
          <p className="text-sm text-muted-foreground">{guidanceMessage}</p>
        )}
      </CardContent>
    </Card>
  );
}
