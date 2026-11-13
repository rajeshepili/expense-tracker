import { useState } from 'react'
import { CheckIcon, ChevronsUpDownIcon } from 'lucide-react'
import { Button } from '#/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '#/components/ui/command'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '#/components/ui/popover'
import { CURRENCIES, currencyLabel, isCurrencyCode } from '#/lib/finance'
import { cn } from 'cn'

export function CurrencyPicker({
  id,
  value,
  onValueChange,
  className,
}: {
  id?: string
  value: string
  onValueChange: (value: string) => void
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const codes = isCurrencyCode(value) ? CURRENCIES : [value, ...CURRENCIES]

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn('w-full justify-between font-normal', className)}
        >
          <span className="truncate">{currencyLabel(value)}</span>
          <ChevronsUpDownIcon className="size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[var(--radix-popover-trigger-width)] p-0"
        align="start"
      >
        <Command>
          <CommandInput placeholder="Search currency…" />
          <CommandList className="max-h-64 md:max-h-72">
            <CommandEmpty>No currency found.</CommandEmpty>
            <CommandGroup>
              {codes.map((code) => (
                <CommandItem
                  key={code}
                  value={`${code} ${currencyLabel(code)}`}
                  onSelect={() => {
                    onValueChange(code)
                    setOpen(false)
                  }}
                >
                  <CheckIcon
                    className={cn(
                      'size-4',
                      value === code ? 'opacity-100' : 'opacity-0',
                    )}
                  />
                  {currencyLabel(code)}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
