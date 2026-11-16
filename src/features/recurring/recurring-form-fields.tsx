import { CategorySelect, AccountSelect } from '#/features/shared/entity-selects'
import { Field, FieldGroup, FieldLabel } from '#/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select'
import { cadenceOptions } from '#/lib/finance'
import { withForm } from '#/lib/form'
import { emptyRecurringForm } from '#/lib/recurring-form'
import { isCategoryType } from '#/lib/types'

type NamedOption = { id: string; name: string }

const recurringFormFieldProps: {
  categories: NamedOption[]
  incomeCategories: NamedOption[]
  accounts: NamedOption[]
  currency: string
} = {
  categories: [],
  incomeCategories: [],
  accounts: [],
  currency: 'USD',
}

export const RecurringFormFields = withForm({
  defaultValues: emptyRecurringForm(),
  props: recurringFormFieldProps,
  render: function Render({
    form,
    categories,
    incomeCategories,
    accounts,
    currency,
  }) {
    return (
      <FieldGroup className="gap-4 py-2">
        <form.AppField name="kind">
          {(field) => (
            <Field>
              <FieldLabel htmlFor="recurring-kind">Type</FieldLabel>
              <Select
                value={field.state.value}
                onValueChange={(value) => {
                  if (!isCategoryType(value)) return
                  field.handleChange(value)
                  form.setFieldValue('categoryId', '')
                  field.handleBlur()
                }}
              >
                <SelectTrigger id="recurring-kind" className="w-full">
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="expense">Expense / bill</SelectItem>
                    <SelectItem value="income">Income</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          )}
        </form.AppField>
        <form.AppField
          name="name"
          validators={{
            onChange: ({ value }) =>
              value.trim() ? undefined : 'Enter a name',
          }}
        >
          {(field) => (
            <field.TextField
              label="Name"
              id="recurring-name"
              placeholder="Internet bill…"
            />
          )}
        </form.AppField>
        <form.AppField name="amount">
          {(field) => (
            <field.AmountField
              label="Amount"
              id="recurring-amount"
              currency={currency}
              kind="transaction"
              placeholder="0.00"
            />
          )}
        </form.AppField>
        <form.Subscribe selector={(state) => state.values.kind}>
          {(kind) => {
            const kindCategories =
              kind === 'income' ? incomeCategories : categories
            return (
              <form.AppField
                name="categoryId"
                validators={{
                  onChange: ({ value }) =>
                    value ? undefined : 'Choose a category',
                }}
              >
                {(field) => (
                  <Field>
                    <FieldLabel htmlFor="recurring-category">
                      Category
                    </FieldLabel>
                    <CategorySelect
                      id="recurring-category"
                      value={field.state.value}
                      options={kindCategories}
                      onValueChange={(categoryId) => {
                        field.handleChange(categoryId)
                        field.handleBlur()
                      }}
                    />
                  </Field>
                )}
              </form.AppField>
            )
          }}
        </form.Subscribe>
        {accounts.length === 1 ? null : (
          <form.AppField name="paymentMethodId">
            {(field) => (
              <Field>
                <FieldLabel htmlFor="recurring-method">Account</FieldLabel>
                <AccountSelect
                  id="recurring-method"
                  value={field.state.value}
                  options={accounts}
                  onValueChange={(paymentMethodId) => {
                    field.handleChange(paymentMethodId)
                    field.handleBlur()
                  }}
                />
              </Field>
            )}
          </form.AppField>
        )}
        <form.AppField name="cadence">
          {(field) => (
            <field.SelectField
              label="Cadence"
              id="recurring-cadence"
              options={cadenceOptions}
            />
          )}
        </form.AppField>
        <form.AppField name="nextDate">
          {(field) => (
            <field.DateField label="Next date" id="recurring-next" />
          )}
        </form.AppField>
      </FieldGroup>
    )
  },
})
