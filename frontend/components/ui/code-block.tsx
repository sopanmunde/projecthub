import * as React from "react"
import { cn } from "@/lib/utils"

type CodeBlockProps = React.ComponentProps<"pre"> & {
  code: string
  language?: string
}

function CodeBlock({ code, language, className, ...props }: CodeBlockProps) {
  return (
    <pre
      data-slot="code-block"
      className={cn(
        "bg-muted text-foreground overflow-x-auto rounded-md border p-4 text-sm",
        className
      )}
      {...props}
    >
      <code data-language={language} className="font-mono whitespace-pre">
        {code}
      </code>
    </pre>
  )
}

export { CodeBlock }