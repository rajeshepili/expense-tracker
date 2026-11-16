import { FieldGroup } from '#/components/ui/field'
import { withForm } from '#/lib/form'
import { emptyForm } from './category-form'

export const CategoryComposerFields = withForm({
  defaultValues: emptyForm(),
  props: {
    idPrefix: 'category',
    typeDisabled: false,
  },
  render: function Render({ form, idPrefix, typeDisabled }) {
    return (
      <FieldGroup className="gap-4 py-2">
        <form.AppField
          name="name"
          validators={{
            onChange: ({ value }) =>
              value.trim() ? undefined : 'Enter a category name',
          }}
        >
          {(field) => (
            <field.TextField
              label="Name"
              id={`${idPrefix}-name`}
              placeholder="Subscriptions…"
            />
          )}
        </form.AppField>
        <form.AppField name="type">
          {(field) => (
            <field.SelectField
              label="Type"
              id={`${idPrefix}-type`}
              disabled={typeDisabled}
              options={[
                { value: 'expense', label: 'Expense' },
                { value: 'income', label: 'Income' },
              ]}
            />
          )}
        </form.AppField>
      </FieldGroup>
    )
  },
})
  