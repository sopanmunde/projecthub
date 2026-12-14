"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export type KanbanColumn<T> = {
  id: string
  title: string
  items: T[]
}

type KanbanProps<T extends { id: string | number; title?: React.ReactNode }> = {
  columns: KanbanColumn<T>[]
  className?: string
  renderItem?: (item: T) => React.ReactNode
}

function Kanban<T extends { id: string | number; title?: React.ReactNode }>({
  columns,
  className,
  renderItem,
}: KanbanProps<T>) {
  return (
    <div data-slot="kanban" className={cn("grid gap-4 md:grid-cols-3", className)}>
      {columns.map((col) => (
        <Card key={col.id} className="bg-muted/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">{col.title}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {col.items.map((item) => (
              <div key={item.id} className="bg-background rounded-md border p-3 text-sm shadow-xs">
                {renderItem ? renderItem(item) : item.title}
              </div>
            ))}
            {col.items.length === 0 && (
              <div className="text-muted-foreground rounded-md border border-dashed p-4 text-center text-xs">
                No items
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export { Kanban }