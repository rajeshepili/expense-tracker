import { forwardRef, useState } from 'react'
import type { ComponentPropsWithoutRef } from 'react'
import { CalendarIcon } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { Calendar } from '#/components/ui/calendar'
import { Input } from '#/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '#/components/ui/popover'
import { useIsMobile } from '#/hooks/use-media-query'
import { formatIsoDate, isIsoDate, todayIso } from '#/lib/finance'
import { cn } from 'cn'

function isoToLocalDate(iso: string): Date | undefined {
  if (!isIsoDate(iso)) return undefined
  return new Date(`${iso}T12:00:00`)
}

function localDateToIso(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const captionFormatter = new Intl.DateTimeFormat(undefined, {
  month: 'long',
  year: 'numeric',
})
const weekdayNameFormatter = new Intl.DateTimeFormat(undefined, {
  weekday: 'narrow',
})

const calendarFormatters = {
  formatCaption: (date: Date) => captionFormatter.format(date),
  formatWeekdayName: (date: Date) => weekdayNameFormatter.format(date),
}

const TriggerButton = forwardRef<
  HTMLButtonElement,
  ComponentPropsWithoutRef<typeof Button> & {
    value: string
    placeholder: string
  }
>(function TriggerButton(
  { id, value, placeholder, className, ...props },
  ref,
) {
  return (
    <Button
      ref={ref}
      id={id}
      type="button"
      variant="outline"
      data-empty={!value}
      className={cn(
        'w-full justify-start text-left font-normal data-[empty=true]:text-muted-foreground',
        className,
      )}
      {...props}
    >
      <CalendarIcon className="size-4 opacity-70" />
      {value && isIsoDate(value) ? formatIsoDate(value, true) : placeholder}
    </Button>
  )
})

export function DatePicker({
  id,
  value,
  onChange,
  className,
  allowClear = false,
  placeholder = 'Pick a date',
}: {
  id?: string
  value: string
  onChange: (iso: string) => void
  className?: string
  allowClear?: boolean
  placeholder?: string
}) {
  const isMobile = useIsMobile()
  const [open, setOpen] = useState(false)
  const selected = isoToLocalDate(value)

  // Phones / touch: OS date picker (iOS wheel, Android calendar).
  // Desktop: custom popover calendar.
  if (isMobile) {
    return (
      <div className="flex items-center gap-2">
        <Input
          id={id}
          type="date"
          autoComplete="off"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={cn('min-w-0 flex-1', className)}
        />
        {allowClear && value ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="shrink-0"
            onClick={() => onChange('')}
          >
            Clear
          </Button>
        ) : null}
      </div>
    )
  }

  function pickDate(date: Date | undefined) {
    if (!date) return
    onChange(localDateToIso(date))
    setOpen(false)
  }

  function clearDate() {
    onChange('')
    setOpen(false)
  }

  function pickToday() {
    onChange(todayIso())
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <TriggerButton
          id={id}
          value={value}
          placeholder={placeholder}
          className={className}
          aria-expanded={open}
        />
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={selected}
          onSelect={pickDate}
          defaultMonth={selected}
          formatters={calendarFormatters}
        />
        <div className="flex items-center justify-between gap-2 border-t px-3 py-2">
          {allowClear ? (
            <Button type="button" variant="ghost" size="sm" onClick={clearDate}>
              Clear
            </Button>
          ) : (
            <span />
          )}
          <Button type="button" variant="ghost" size="sm" onClick={pickToday}>
            Today
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
