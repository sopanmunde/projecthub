import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface PlagiarismResultDisplayProps {
  originalityReport: string;
  improvedAbstract: string;
}

export function PlagiarismResultDisplay({
  originalityReport,
  improvedAbstract,
}: PlagiarismResultDisplayProps) {
  return (
    <Tabs defaultValue="originality" className="mt-4">
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="originality">
          <AlertTriangle className="size-3.5 text-amber-500" />
          Originality Report
        </TabsTrigger>
        <TabsTrigger value="improved">
          <CheckCircle2 className="size-3.5 text-emerald-500" />
          Improved Abstract
        </TabsTrigger>
      </TabsList>

      <TabsContent value="originality">
        <Card className="bg-secondary/30 shadow-xs">
          <CardHeader>
            <CardTitle className="text-base">Originality Report</CardTitle>
            <CardDescription>
              Analysis of the provided abstract for potential plagiarism.
            </CardDescription>
            <CardAction>
              <Badge variant="outline">Gemini AI</Badge>
            </CardAction>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-36">
              <p className="whitespace-pre-wrap text-sm">{originalityReport}</p>
            </ScrollArea>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="improved">
        <Card className="bg-secondary/30 shadow-xs">
          <CardHeader>
            <CardTitle className="text-base">Improved Abstract</CardTitle>
            <CardDescription>
              Suggestions to enhance clarity, conciseness, and originality.
            </CardDescription>
            <CardAction>
              <Badge variant="secondary">Ready to apply</Badge>
            </CardAction>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-36">
              <p className="whitespace-pre-wrap text-sm">{improvedAbstract}</p>
            </ScrollArea>
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
