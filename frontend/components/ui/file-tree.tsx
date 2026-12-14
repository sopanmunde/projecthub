"use client"

import * as React from "react"
import { ChevronRight, File as FileIcon, Folder } from "lucide-react"

import { cn } from "@/lib/utils"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

export type FileTreeNode = {
  name: string
  children?: FileTreeNode[]
}

type FileTreeProps = {
  items: FileTreeNode[]
  className?: string
}

function FileTree({ items, className }: FileTreeProps) {
  return (
    <div data-slot="file-tree" className={cn("text-sm", className)}>
      <FileTreeList items={items} level={0} />
    </div>
  )
}

function FileTreeList({ items, level }: { items: FileTreeNode[]; level: number }) {
  return (
    <ul className="space-y-1">
      {items.map((item) => (
        <li key={`${level}-${item.name}`}>
          {item.children && item.children.length > 0 ? (
            <FileTreeFolder item={item} level={level} />
          ) : (
            <div className={cn("flex items-center gap-2 rounded px-2 py-1 hover:bg-accent", level > 0 && "ml-4")}>
              <FileIcon className="size-4 text-muted-foreground" />
              <span>{item.name}</span>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}

function FileTreeFolder({ item, level }: { item: FileTreeNode; level: number }) {
  const [open, setOpen] = React.useState(false)
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className={cn("flex w-full items-center gap-2 rounded px-2 py-1 hover:bg-accent", level > 0 && "ml-4")}>
        <ChevronRight className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-90")} />
        <Folder className="size-4 text-muted-foreground" />
        <span>{item.name}</span>
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-1 ml-2 border-l pl-2">
        <FileTreeList items={item.children ?? []} level={level + 1} />
      </CollapsibleContent>
    </Collapsible>
  )
}

export { FileTree }