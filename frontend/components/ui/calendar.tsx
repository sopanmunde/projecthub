"use client"

import * as React from "react"
import {
  addDays,
  addMonths,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns"
import { ChevronLeft, ChevronRight } from "lucide-react"

import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"

const WEEKDAYS = [
  { short: "Su", full: "Sunday" },
  { short: "Mo", full: "Monday" },
  { short: "Tu", full: "Tuesday" },
  { short: "We", full: "Wednesday" },
  { short: "Th", full: "Thursday" },
  { short: "Fr", full: "Friday" },
  { short: "Sa", full: "Saturday" },
] as const

export type CalendarProps = {
  mode?: "single"
  selected?: Date
  onSelect?: (date: Date | undefined) => void
  month?: Date
  defaultMonth?: Date
  onMonthChange?: (month: Date) => void
  disabled?: boolean | ((date: Date) => boolean)
  showOutsideDays?: boolean
  initialFocus?: boolean
  className?: string
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6
}

/** React 19 compatible calendar built on date-fns and shadcn tokens. */
function Calendar({
  selected,
  onSelect,
  month: controlledMonth,
  defaultMonth,
  onMonthChange,
  disabled,
  showOutsideDays = true,
  initialFocus = false,
  className,
  weekStartsOn = 0,
}: CalendarProps) {
  const headingId = React.useId()
  const [uncontrolledMonth, setUncontrolledMonth] = React.useState<Date>(() =>
    startOfMonth(controlledMonth ?? selected ?? defaultMonth ?? new Date())
  )
  const displayMonth = controlledMonth ? startOfMonth(controlledMonth) : uncontrolledMonth

  const [focusedDate, setFocusedDate] = React.useState<Date>(
    () => selected ?? defaultMonth ?? new Date()
  )
  const dayButtonRefs = React.useRef<Record<string, HTMLButtonElement | null>>({})

  const setDisplayMonth = React.useCallback(
    (next: Date) => {
      const normalized = startOfMonth(next)
      if (!controlledMonth) {
        setUncontrolledMonth(normalized)
      }
      onMonthChange?.(normalized)
    },
    [controlledMonth, onMonthChange]
  )

  const focusDay = React.useCallback(
    (target: Date) => {
      setFocusedDate(target)
      if (!isSameMonth(target, displayMonth)) {
        setDisplayMonth(target)
      }
      requestAnimationFrame(() => {
        const key = format(target, "yyyy-MM-dd")
        dayButtonRefs.current[key]?.focus()
      })
    },
    [displayMonth, setDisplayMonth]
  )

  React.useEffect(() => {
    if (!initialFocus) return
    const target = selected ?? startOfMonth(displayMonth)
    const key = format(target, "yyyy-MM-dd")
    requestAnimationFrame(() => {
      dayButtonRefs.current[key]?.focus()
    })
    // Run intentionally once on mount for popover initialFocus parity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const gridStart = startOfWeek(startOfMonth(displayMonth), { weekStartsOn })
  const days = React.useMemo(
    () => Array.from({ length: 42 }, (_, idx) => addDays(gridStart, idx)),
    [gridStart]
  )
  const weeks = React.useMemo(
    () => Array.from({ length: 6 }, (_, row) => days.slice(row * 7, row * 7 + 7)),
    [days]
  )

  const isDayDisabled = React.useCallback(
    (day: Date) => {
      if (typeof disabled === "boolean") return disabled
      if (typeof disabled === "function") return disabled(day)
      return false
    },
    [disabled]
  )

  const orderedWeekdays = React.useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => WEEKDAYS[(weekStartsOn + i) % 7]),
    [weekStartsOn]
  )

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, day: Date) => {
    let nextDate: Date | null = null
    switch (e.key) {
      case "ArrowLeft":
        nextDate = addDays(day, -1)
        break
      case "ArrowRight":
        nextDate = addDays(day, 1)
        break
      case "ArrowUp":
        nextDate = addDays(day, -7)
        break
      case "ArrowDown":
        nextDate = addDays(day, 7)
        break
      case "Home":
        nextDate = startOfWeek(day, { weekStartsOn })
        break
      case "End":
        nextDate = endOfWeek(day, { weekStartsOn })
        break
      case "PageUp":
        nextDate = subMonths(day, 1)
        break
      case "PageDown":
        nextDate = addMonths(day, 1)
        break
      default:
        return
    }
    e.preventDefault()
    focusDay(nextDate)
  }

  return (
    <div
      data-slot="calendar"
      className={cn("w-fit select-none p-3", className)}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setDisplayMonth(subMonths(displayMonth, 1))}
          aria-label="Go to previous month"
          className={cn(
            buttonVariants({ variant: "outline", size: "icon" }),
            "size-8 rounded-md p-0 transition-colors duration-150"
          )}
        >
          <ChevronLeft className="size-4" />
        </button>

        <div
          id={headingId}
          aria-live="polite"
          className="text-sm font-medium tracking-tight text-foreground"
        >
          {format(displayMonth, "MMMM yyyy")}
        </div>

        <button
          type="button"
          onClick={() => setDisplayMonth(addMonths(displayMonth, 1))}
          aria-label="Go to next month"
          className={cn(
            buttonVariants({ variant: "outline", size: "icon" }),
            "size-8 rounded-md p-0 transition-colors duration-150"
          )}
        >
          <ChevronRight className="size-4" />
        </button>
      </div>

      <table role="grid" aria-labelledby={headingId} className="w-full border-collapse">
        <thead>
          <tr className="grid grid-cols-7 gap-1">
            {orderedWeekdays.map((wd) => (
              <th
                key={wd.full}
                scope="col"
                abbr={wd.full}
                className="flex h-8 w-9 items-center justify-center text-xs font-medium text-muted-foreground"
              >
                {wd.short}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="mt-1 flex flex-col gap-1">
          {weeks.map((week, rowIdx) => (
            <tr key={rowIdx} className="grid grid-cols-7 gap-1">
              {week.map((day) => {
                const key = format(day, "yyyy-MM-dd")
                const outside = !isSameMonth(day, displayMonth)
                if (outside && !showOutsideDays) {
                  return <td key={key} className="size-9" aria-hidden />
                }

                const dayDisabled = isDayDisabled(day)
                const isSelected = Boolean(selected && isSameDay(day, selected))
                const today = isToday(day)
                const isTabTarget = isSameDay(day, focusedDate)

                return (
                  <td
                    key={key}
                    role="gridcell"
                    aria-selected={isSelected}
                    className="p-0 text-center"
                  >
                    <button
                      ref={(el) => {
                        dayButtonRefs.current[key] = el
                      }}
                      type="button"
                      tabIndex={isTabTarget ? 0 : -1}
                      disabled={dayDisabled}
                      aria-label={format(day, "PPPP")}
                      aria-pressed={isSelected}
                      aria-current={today ? "date" : undefined}
                      onKeyDown={(e) => handleKeyDown(e, day)}
                      onClick={() => {
                        if (dayDisabled) return
                        setFocusedDate(day)
                        if (outside) setDisplayMonth(day)
                        onSelect?.(isSelected ? undefined : day)
                      }}
                      className={cn(
                        buttonVariants({ variant: "ghost", size: "icon" }),
                        "size-9 rounded-md p-0 text-sm font-normal tabular-nums transition-colors duration-150",
                        outside && "text-muted-foreground/60",
                        today && !isSelected && "border border-border bg-accent/60 font-medium text-accent-foreground",
                        isSelected &&
                          "bg-primary font-medium text-primary-foreground hover:bg-primary hover:text-primary-foreground focus-visible:bg-primary focus-visible:text-primary-foreground",
                        dayDisabled && "pointer-events-none opacity-40"
                      )}
                    >
                      {format(day, "d")}
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

Calendar.displayName = "Calendar"

export { Calendar }
