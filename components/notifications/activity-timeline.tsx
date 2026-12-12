"use client";

import * as React from "react";
import { Bell, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from "@/components/ui/item";
import { ScrollArea } from "@/components/ui/scroll-area";
import { EmptyState } from "@/components/dashboard/shared/empty-state";
import { cn } from "@/lib/utils";

interface NotificationItem {
  id: string;
  title: string;
  description?: string;
  time: string;
  unread?: boolean;
  type?: "info" | "success" | "warning" | "error";
  href?: string;
}

interface AnimatedListProps {
  items: NotificationItem[];
  emptyMessage?: string;
  onSelectItem?: (item: NotificationItem) => void;
  className?: string;
}

export function AnimatedList({
  items,
  emptyMessage = "No notifications.",
  onSelectItem,
  className,
}: AnimatedListProps) {
  if (items.length === 0) {
    return <EmptyState title={emptyMessage} icon={Bell} compact className={className} />;
  }

  return (
    <ScrollArea className={cn("max-h-80", className)}>
      <ItemGroup className="rounded-lg border">
        {items.map((item, idx) => (
          <React.Fragment key={item.id}>
            <Item
              size="sm"
              className={cn(
                "cursor-pointer transition-colors hover:bg-muted/50",
                item.unread && "bg-primary/[0.04]"
              )}
              onClick={() => onSelectItem?.(item)}
            >
              <ItemMedia variant="icon">
                <Bell className={cn("size-4", item.unread ? "text-primary" : "text-muted-foreground")} />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>
                  <span className="truncate">{item.title}</span>
                  {item.unread && (
                    <Badge variant="default" className="h-5 px-1.5 text-xs">
                      New
                    </Badge>
                  )}
                </ItemTitle>
                {item.description && (
                  <ItemDescription className="text-xs">{item.description}</ItemDescription>
                )}
              </ItemContent>
              <ItemActions className="text-xs text-muted-foreground">
                <span>{item.time}</span>
                <ChevronRight className="size-3.5" />
              </ItemActions>
            </Item>
            {idx < items.length - 1 && <ItemSeparator />}
          </React.Fragment>
        ))}
      </ItemGroup>
    </ScrollArea>
  );
}

interface ActivityTimelineProps {
  items: {
    id: string;
    actor: string;
    action: string;
    target: string;
    time: string;
    type?: "info" | "success" | "warning" | "error";
  }[];
  className?: string;
}

export function ActivityTimeline({ items, className }: ActivityTimelineProps) {
  if (items.length === 0) {
    return <EmptyState title="No recent activity." compact className={className} />;
  }

  return (
    <ItemGroup className={cn("rounded-lg border", className)}>
      {items.map((item, idx) => (
        <React.Fragment key={item.id}>
          <Item size="sm">
            <ItemMedia>
              <span
                className={cn(
                  "size-2.5 rounded-full",
                  item.type === "success" && "bg-emerald-500",
                  item.type === "warning" && "bg-amber-500",
                  item.type === "error" && "bg-destructive",
                  (!item.type || item.type === "info") && "bg-primary"
                )}
              />
            </ItemMedia>
            <ItemContent>
              <ItemTitle className="flex-wrap text-xs sm:text-sm">
                <span className="font-semibold">{item.actor}</span>
                <span className="font-normal text-muted-foreground">{item.action}</span>
                <Badge variant="outline" className="text-xs font-medium">
                  {item.target}
                </Badge>
              </ItemTitle>
            </ItemContent>
            <ItemActions className="text-xs text-muted-foreground">{item.time}</ItemActions>
          </Item>
          {idx < items.length - 1 && <ItemSeparator />}
        </React.Fragment>
      ))}
    </ItemGroup>
  );
}
