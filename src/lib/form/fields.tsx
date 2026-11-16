import type { ReactNode } from 'react'
import { Field, FieldError, FieldLabel } from '#/components/ui/field'
import { Input } from '#/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select'
import { CurrencyPicker } from '#/features/shared/currency-picker'
import { DatePicker } from '#/features/shared/date-picker'
import {
  amountInputMode,
  amountInputStep
  
} from '#/lib/finance'
import type {AmountStepKind} from '#/lib/finance';
import { useFieldContext } from './contexts'
import { fieldErrorText } from './field-error-text'

function FieldShell({
  label,
  htmlFor,
  children,
  description,
}: {
  label: string
  htmlFor: string
  children: ReactNode
  description?: ReactNode
}) {
  const field = useFieldContext()
  const showError =
    field.state.meta.isTouched && !field.state.meta.isValid
  const error = showError ? fieldErrorText(field.state.meta.errors) : null

  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={htmlFor}>{label}</FieldLabel>
      {children}
      {description}
      {error ? <FieldError>{error}</FieldError> : null}
    </Field>
  )
}

export function TextField({
  label,
  id,
  placeholder,
  autoComplete = 'off',
  spellCheck = false,
  disabled,
  className,
}: {
  label: string
  id?: string
  placeholder?: string
  autoComplete?: string
  spellCheck?: boolean
  disabled?: boolean
  className?: string
}) {
  const field = useFieldContext<string>()
  const inputId = id ?? field.name
  return (
    <FieldShell label={label} htmlFor={inputId}>
      <Input
        id={inputId}
        name={field.name}
        autoComplete={autoComplete}
        spellCheck={spellCheck}
        placeholder={placeholder}
        disabled={disabled}
        className={className}
        value={field.state.value}
        onBlur={field.handleBlur}
        onChange={(event) => field.handleChange(event.target.value)}
      />
    </FieldShell>
  )
}

export function AmountField({
  label,
  id,
  currency,
  kind,
  placeholder,
  disabled,
  className,
  description,
}: {
  label: string
  id?: string
  currency: string
  kind: AmountStepKind
  placeholder?: string
  disabled?: boolean
  className?: string
  description?: ReactNode
}) {
  const field = useFieldContext<string>()
  const inputId = id ?? field.name
  return (
    <FieldShell label={label} htmlFor={inputId} description={description}>
      <Input
        id={inputId}
        name={field.name}
        type="number"
        inputMode={amountInputMode(currency)}
        step={amountInputStep(currency, kind)}
        min={0}
        autoComplete="off"
        placeholder={placeholder}
        disabled={disabled}
        className={className}
        value={field.state.value}
        onBlur={field.handleBlur}
        onChange={(event) => field.handleChange(event.target.value)}
      />
    </FieldShell>
  )
}

export type SelectOption = {
  value: string
  label: string
  disabled?: boolean
}

export function SelectField({
  label,
  id,
  options,
  placeholder = 'Choose…',
  disabled,
  className,
}: {
  label: string
  id?: string
  options: SelectOption[]
  placeholder?: string
  disabled?: boolean
  className?: string
}) {
  const field = useFieldContext<string>()
  const inputId = id ?? field.name
  const value = field.state.value || undefined
  return (
    <FieldShell label={label} htmlFor={inputId}>
      <Select
        value={value}
        onValueChange={(next) => {
          field.handleChange(next)
          field.handleBlur()
        }}
        disabled={disabled}
      >
        <SelectTrigger id={inputId} className={className ?? 'w-full'}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {options.map((option) => (
              <SelectItem
                key={option.value}
                value={option.value}
                disabled={option.disabled}
              >
                {option.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </FieldShell>
  )
}

export function DateField({
  label,
  id,
  allowClear = false,
  placeholder,
  className,
}: {
  label: string
  id?: string
  allowClear?: boolean
  placeholder?: string
  className?: string
}) {
  const field = useFieldContext<string>()
  const inputId = id ?? field.name
  return (
    <FieldShell label={label} htmlFor={inputId}>
      <DatePicker
        id={inputId}
        value={field.state.value}
        onChange={(iso) => {
          field.handleChange(iso)
          field.handleBlur()
        }}
        allowClear={allowClear}
        placeholder={placeholder}
        className={className}
      />
    </FieldShell>
  )
}

export function CurrencyField({
  label,
  id,
  className,
}: {
  label: string
  id?: string
  className?: string
}) {
  const field = useFieldContext<string>()
  const inputId = id ?? field.name
  return (
    <FieldShell label={label} htmlFor={inputId}>
      <CurrencyPicker
        id={inputId}
        value={field.state.value}
        onValueChange={(next) => {
          field.handleChange(next)
          field.handleBlur()
        }}
        className={className}
      />
    </FieldShell>
  )
}
