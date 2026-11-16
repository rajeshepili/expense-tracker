import { FieldGroup } from '#/components/ui/field'
import { withForm } from '#/lib/form'
import { emptySavingsForm } from '#/lib/savings-form'
import type { SelectOption } from '#/lib/form'

const goalComposerFieldProps: {
  currency: string
  categoryOptions: SelectOption[]
} = {
  currency: 'USD',
  categoryOptions: [],
}

export const GoalComposerFields = withForm({
  defaultValues: emptySavingsForm(),
  props: goalComposerFieldProps,
  render: function Render({ form, currency, categoryOptions }) {
    return (
      <FieldGroup className="gap-4 py-2">
        <form.AppField
          name="name"
          validators={{
            onChange: ({ value }) =>
              value.trim() ? undefined : 'Enter a goal name',
          }}
        >
          {(field) => (
            <field.TextField
              label="Name"
              id="goal-name"
              placeholder="Emergency fund…"
            />
          )}
        </form.AppField>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <form.AppField
            name="targetAmount"
            validators={{
              onChange: ({ value }) => {
                const trimmed = value.trim()
                if (!trimmed) return 'Enter a target amount greater than 0'
                const n = Number(trimmed)
                if (!Number.isFinite(n) || n <= 0) {
                  return 'Enter a target amount greater than 0'
                }
                return undefined
              },
            }}
          >
            {(field) => (
              <field.AmountField
                label="Target amount"
                id="goal-target"
                currency={currency}
                kind="contribution"
                placeholder="1000.00"
              />
            )}
          </form.AppField>
          <form.AppField
            name="currentAmount"
            validators={{
              onChange: ({ value }) => {
                const trimmed = value.trim()
                if (!trimmed) return undefined
                const n = Number(trimmed)
                if (!Number.isFinite(n) || n < 0) {
                  return 'Current amount must be 0 or more'
                }
                return undefined
              },
            }}
          >
            {(field) => (
              <field.AmountField
                label="Current amount"
                id="goal-current"
                currency={currency}
                kind="contribution"
                placeholder="0.00"
              />
            )}
          </form.AppField>
        </div>
        <form.AppField name="targetDate">
          {(field) => (
            <field.DateField
              label="Target date (optional)"
              id="goal-date"
              allowClear
              placeholder="No target date"
            />
          )}
        </form.AppField>
        <form.AppField name="categoryId">
          {(field) => (
            <field.SelectField
              label="Income category (optional)"
              id="goal-category"
              placeholder="Any income"
              className="min-h-11 w-full md:min-h-9"
              options={[
                { value: '__none__', label: 'Any income' },
                ...categoryOptions,
              ]}
            />
          )}
        </form.AppField>
      </FieldGroup>
    )
  },
})
