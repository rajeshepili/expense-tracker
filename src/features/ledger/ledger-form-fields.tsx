import type { RefObject } from 'react'
import { cn } from 'cn'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { AccountSelect, CategorySelect } from '#/features/shared/entity-selects'
import { withForm } from '#/lib/form'
import { emptyLedgerForm } from '#/lib/ledger-form'
import { canTransferBetweenAccounts } from '#/lib/sole-account'
import { readTransactionDefaults } from '#/lib/transaction-defaults'
import type { TransactionType } from '#/lib/types'

type NamedOption = { id: string; name: string }

const ledgerFormFieldProps: {
  categories: NamedOption[]
  methods: NamedOption[]
  currency: string
  descriptionRef: RefObject<HTMLInputElement | null> | undefined
  onTypeChange: (type: TransactionType) => void
} = {
  categories: [],
  methods: [],
  currency: 'USD',
  descriptionRef: undefined,
  onTypeChange: (_type) => {},
}

export const LedgerFormFields = withForm({
  defaultValues: emptyLedgerForm(),
  props: ledgerFormFieldProps,
  render: function Render({
    form,
    categories,
    methods,
    currency,
    descriptionRef,
    onTypeChange,
  }) {
    return (
      <form.Subscribe selector={(state) => state.values.type}>
        {(type) => {
          const isTransfer = type === 'transfer'
          const showTransfer = canTransferBetweenAccounts(methods)
          const soleAccount = methods.length === 1
          const typeOptions = [
            { id: 'expense' as const, label: 'Expense' },
            { id: 'income' as const, label: 'Income' },
            ...(showTransfer
              ? [{ id: 'transfer' as const, label: 'Transfer' }]
              : []),
          ] as const

          return (
            <div className="grid gap-4 py-2">
              <div
                className={cn(
                  'grid gap-1 rounded-lg border bg-muted/40 p-1',
                  showTransfer ? 'grid-cols-3' : 'grid-cols-2',
                )}
                role="group"
                aria-label="Transaction type"
              >
                {typeOptions.map((option) => (
                  <Button
                    key={option.id}
                    type="button"
                    size="sm"
                    variant="ghost"
                    className={cn(
                      'min-h-11 md:min-h-8',
                      type === option.id
                        ? option.id === 'expense'
                          ? 'bg-card text-expense shadow-sm ring-1 ring-expense/25 hover:bg-card hover:text-expense'
                          : option.id === 'income'
                            ? 'bg-card text-income shadow-sm ring-1 ring-income/25 hover:bg-card hover:text-income'
                            : 'bg-card text-foreground shadow-sm ring-1 ring-border hover:bg-card'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                    onClick={() => {
                      const defaults = readTransactionDefaults()
                      const sole =
                        methods.length === 1 ? (methods[0]?.id ?? null) : null
                      const current = form.state.values
                      form.setFieldValue('type', option.id)
                      form.setFieldValue(
                        'categoryId',
                        option.id === 'transfer'
                          ? ''
                          : (defaults.categoryIdByType[option.id] ?? ''),
                      )
                      if (option.id === 'transfer') {
                        form.setFieldValue('paymentMethodId', '')
                      } else {
                        form.setFieldValue('fromAccountId', '')
                        form.setFieldValue('toAccountId', '')
                        form.setFieldValue(
                          'paymentMethodId',
                          current.paymentMethodId || sole || '',
                        )
                      }
                      onTypeChange(option.id)
                    }}
                  >
                    {option.label}
                  </Button>
                ))}
              </div>
              <form.AppField name="description">
                {(field) => (
                  <div className="grid gap-2">
                    <Label htmlFor="ledger-description">
                      {isTransfer ? 'Note (optional)' : 'Description'}
                    </Label>
                    <Input
                      ref={descriptionRef}
                      id="ledger-description"
                      name={field.name}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder={
                        isTransfer ? 'Optional note…' : 'Coffee shop…'
                      }
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(event) =>
                        field.handleChange(event.target.value)
                      }
                    />
                  </div>
                )}
              </form.AppField>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <form.AppField name="amount">
                  {(field) => (
                    <field.AmountField
                      label="Amount"
                      id="ledger-amount"
                      currency={currency}
                      kind="transaction"
                      placeholder="0.00"
                    />
                  )}
                </form.AppField>
                <form.AppField name="date">
                  {(field) => (
                    <field.DateField label="Date" id="ledger-date" />
                  )}
                </form.AppField>
              </div>
              <div
                key={isTransfer ? 'transfer' : 'standard'}
                className="composer-fields-pane grid gap-4"
              >
                {isTransfer ? (
                  <>
                    <form.Subscribe
                      selector={(state) => state.values.toAccountId}
                    >
                      {(toAccountId) => (
                        <form.AppField name="fromAccountId">
                          {(field) => (
                            <div className="grid gap-2">
                              <Label htmlFor="ledger-from-account">
                                From account
                              </Label>
                              <AccountSelect
                                id="ledger-from-account"
                                value={field.state.value}
                                options={methods.filter(
                                  (account) => account.id !== toAccountId,
                                )}
                                placeholder="Choose account"
                                allowNone={false}
                                onValueChange={(fromAccountId) => {
                                  field.handleChange(fromAccountId)
                                  field.handleBlur()
                                }}
                              />
                            </div>
                          )}
                        </form.AppField>
                      )}
                    </form.Subscribe>
                    <form.Subscribe
                      selector={(state) => state.values.fromAccountId}
                    >
                      {(fromAccountId) => (
                        <form.AppField name="toAccountId">
                          {(field) => (
                            <div className="grid gap-2">
                              <Label htmlFor="ledger-to-account">
                                To account
                              </Label>
                              <AccountSelect
                                id="ledger-to-account"
                                value={field.state.value}
                                options={methods.filter(
                                  (account) => account.id !== fromAccountId,
                                )}
                                placeholder="Choose account"
                                allowNone={false}
                                onValueChange={(toAccountId) => {
                                  field.handleChange(toAccountId)
                                  field.handleBlur()
                                }}
                              />
                            </div>
                          )}
                        </form.AppField>
                      )}
                    </form.Subscribe>
                  </>
                ) : (
                  <>
                    <form.AppField name="categoryId">
                      {(field) => (
                        <div className="grid gap-2">
                          <Label htmlFor="ledger-category">Category</Label>
                          <CategorySelect
                            id="ledger-category"
                            value={field.state.value}
                            options={categories}
                            onValueChange={(categoryId) => {
                              field.handleChange(categoryId)
                              field.handleBlur()
                            }}
                          />
                        </div>
                      )}
                    </form.AppField>
                    {soleAccount ? null : (
                      <form.AppField name="paymentMethodId">
                        {(field) => (
                          <div className="grid gap-2">
                            <Label htmlFor="ledger-account">Account</Label>
                            <AccountSelect
                              id="ledger-account"
                              value={field.state.value}
                              options={methods}
                              placeholder="Optional account"
                              onValueChange={(paymentMethodId) => {
                                field.handleChange(paymentMethodId)
                                field.handleBlur()
                              }}
                            />
                          </div>
                        )}
                      </form.AppField>
                    )}
                  </>
                )}
              </div>
            </div>
          )
        }}
      </form.Subscribe>
    )
  },
})
