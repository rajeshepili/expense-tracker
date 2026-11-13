import { Field, FieldGroup, FieldLabel } from '#/components/ui/field'
import { Input } from '#/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select'
import type { CategoryType } from '#/lib/types'
import type { CategoryFormState } from './category-form'

export function CategoryComposerFields({
  form,
  onChange,
  idPrefix = 'category',
}: {
  form: CategoryFormState
  onChange: (next: CategoryFormState) => void
  idPrefix?: string
}) {
  const nameId = `${idPrefix}-name`
  const typeId = `${idPrefix}-type`
  return (
    <FieldGroup className="gap-4 py-2">
      <Field>
        <FieldLabel htmlFor={nameId}>Name</FieldLabel>
        <Input
          id={nameId}
          name="name"
          autoComplete="off"
          spellCheck={false}
          placeholder="Subscriptions…"
          value={form.name}
          onChange={(event) =>
            onChange({ ...form, name: event.target.value })
          }
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={typeId}>Type</FieldLabel>
        <Select
          value={form.type}
          onValueChange={(value) =>
            onChange({ ...form, type: value as CategoryType })
          }
        >
          <SelectTrigger id={typeId} className="w-full">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="expense">Expense</SelectItem>
              <SelectItem value="income">Income</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
    </FieldGroup>
  )
}
