"use client"

import * as React from "react"
import { format } from "date-fns"
import { CalendarIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

type DateTimePickerProps = {
  value?: Date
  onChange?: (date: Date | undefined) => void
  placeholder?: string
  className?: string
  disabled?: boolean
}

function DateTimePicker({
  value,
  onChange,
  placeholder = "Pick date and time",
  className,
  disabled,
}: DateTimePickerProps) {
  const [open, setOpen] = React.useState(false)
  const [time, setTime] = React.useState("")

  React.useEffect(() => {
    if (!value) return
    const hh = String(value.getHours()).padStart(2, "0")
    const mm = String(value.getMinutes()).padStart(2, "0")
    setTime(`${hh}:${mm}`)
  }, [value])

  const handleDateSelect = (date: Date | undefined) => {
    if (!date) {
      onChange?.(undefined)
      return
    }
    const next = new Date(date)
    if (time) {
      const [h, m] = time.split(":").map((n) => Number(n))
      if (!Number.isNaN(h)) next.setHours(h)
      if (!Number.isNaN(m)) next.setMinutes(m)
    }
    onChange?.(next)
  }

  const handleTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextTime = e.target.value
    setTime(nextTime)
    if (!value) return
    const [h, m] = nextTime.split(":").map((n) => Number(n))
    const next = new Date(value)
    if (!Number.isNaN(h)) next.setHours(h)
    if (!Number.isNaN(m)) next.setMinutes(m)
    onChange?.(next)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          data-empty={!value}
          disabled={disabled}
          className={cn(
            "w-full justify-start text-left text-sm font-normal data-[empty=true]:text-muted-foreground",
            className
          )}
        >
          <CalendarIcon className="mr-2 size-4" />
          {value ? format(value, "PPP p") : <span>{placeholder}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto space-y-3 p-3" align="start">
        <Calendar mode="single" selected={value} onSelect={handleDateSelect} initialFocus />
        <div className="flex items-center gap-2 border-t pt-3">
          <Input
            type="time"
            aria-label="Select time"
            value={time}
            onChange={handleTimeChange}
            disabled={disabled}
          />
          <Button type="button" size="sm" variant="secondary" onClick={() => setOpen(false)}>
            Done
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

export { DateTimePicker }