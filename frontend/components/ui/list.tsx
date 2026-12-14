"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

type ListProps<T> = {
  items: T[]
  renderItem: (item: T, index: number) => React.ReactNode
  className?: string
  empty?: React.ReactNode
}

function List<T>({ items, renderItem, className, empty = null }: ListProps<T>) {
  if (items.length === 0) return <>{empty}</>
  return (
    <ul data-slot="list" className={cn("divide-y rounded-md border", className)}>
      {items.map((item, index) => (
        <li key={index} className="p-3">
          {renderItem(item, index)}
        </li>
      ))}
    </ul>
  )
}

export { List }