import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { expenseCategories } from '#/data/sample-ledger'
import { CategoryComposerFields } from '#/features/categories/category-composer-fields'
import { emptyForm } from '#/features/categories/category-form'
import { ComposerFormModal } from '#/features/shared/composer-form-modal'
import { useAppForm } from '#/lib/form'
import type { CategoryType } from '#/lib/types'
import { cn } from 'cn'

export type CustomOnboardingCategory = {
  name: string
  type: CategoryType
}

type CategoriesStepProps = {
  headingId: string
  selectedExpenses: string[]
  customCategories: CustomOnboardingCategory[]
  mutationPending: boolean
  mutationError: string | null
  onToggleExpense: (name: string) => void
  onSelectCommon: () => void
  onClear: () => void
  onAddCustom: (category: CustomOnboardingCategory) => string | null
  onRemoveCustom: (category: CustomOnboardingCategory) => void
  onFinish: () => void
  onBack: () => void
}

export function CategoriesStep({
  headingId,
  selectedExpenses,
  customCategories,
  mutationPending,
  mutationError,
  onToggleExpense,
  onSelectCommon,
  onClear,
  onAddCustom,
  onRemoveCustom,
  onFinish,
  onBack,
}: CategoriesStepProps) {
  const [composerOpen, setComposerOpen] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const form = useAppForm({
    defaultValues: emptyForm(),
    onSubmit: async ({ value }) => {
      setFormError(null)
      const error = onAddCustom({
        name: value.name.trim(),
        type: value.type,
      })
      if (error) {
        setFormError(error)
        return
      }
      form.reset(emptyForm())
      setComposerOpen(false)
    },
  })

  const hasSelection =
    selectedExpenses.length > 0 || customCategories.length > 0

  function openCreate() {
    form.reset(emptyForm())
    setFormError(null)
    setComposerOpen(true)
  }

  return (
    <>
      <div className="space-y-2">
        <h1
          id={headingId}
          className="text-pretty text-2xl font-semibold tracking-tight text-foreground"
        >
          Categories
        </h1>
        <p className="text-pretty text-sm text-muted-foreground">
          Pick expense tags to start with. Income is always included — add your
          own expense or income categories below.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="pressable"
          onClick={onSelectCommon}
        >
          Select common
        </Button>
        <form.Subscribe
          selector={(state) =>
            [
              state.values.name,
              state.canSubmit,
              state.isSubmitting,
            ] as const
          }
        >
          {([name, canSubmit, isSubmitting]) => (
            <ComposerFormModal
              open={composerOpen}
              onOpenChange={(open) => {
                if (!open && isSubmitting) return
                setComposerOpen(open)
                if (!open) {
                  form.reset(emptyForm())
                  setFormError(null)
                }
              }}
              trigger={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="pressable"
                  onClick={openCreate}
                >
                  <Plus data-icon="inline-start" />
                  Add category
                </Button>
              }
              title="Add category"
              description="Available as soon as setup finishes."
              submitLabel="Add"
              pending={isSubmitting}
              submitDisabled={!name.trim() || !canSubmit || isSubmitting}
              submitTitle={
                !name.trim() ? 'Enter a category name' : undefined
              }
              error={formError}
              onSubmit={() => void form.handleSubmit()}
            >
              <CategoryComposerFields
                form={form}
                idPrefix="onboarding-category"
                typeDisabled={false}
              />
            </ComposerFormModal>
          )}
        </form.Subscribe>
        {hasSelection ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="pressable"
            onClick={onClear}
          >
            Clear
          </Button>
        ) : null}
      </div>

      <div
        className="grid grid-cols-2 gap-2 sm:grid-cols-3"
        role="group"
        aria-label="Expense categories"
      >
        {expenseCategories.map((name) => {
          const selected = selectedExpenses.includes(name)
          return (
            <button
              key={name}
              type="button"
              onClick={() => onToggleExpense(name)}
              className={cn(
                'pressable min-h-11 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                selected
                  ? 'border-ring/60 bg-secondary font-medium ring-2 ring-ring/30'
                  : 'hover:bg-muted',
              )}
              aria-pressed={selected}
            >
              {name}
            </button>
          )
        })}
      </div>

      {customCategories.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            Your categories
          </p>
          <div className="flex flex-wrap gap-2" role="list">
            {customCategories.map((category) => (
              <div
                key={`${category.type}:${category.name}`}
                role="listitem"
                className="flex min-h-11 items-center gap-1.5 rounded-lg border border-ring/40 bg-secondary/60 px-2.5 py-1.5 text-sm"
              >
                <span className="font-medium">{category.name}</span>
                <span className="text-xs capitalize text-muted-foreground">
                  {category.type}
                </span>
                <button
                  type="button"
                  className="ml-0.5 cursor-pointer rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label={`Remove ${category.name}`}
                  onClick={() => onRemoveCustom(category)}
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {mutationError ? (
        <p className="text-sm text-destructive" role="alert">
          {mutationError}
        </p>
      ) : null}

      <div className="flex flex-col gap-3">
        <Button
          size="lg"
          className="pressable min-h-11 w-full"
          disabled={mutationPending}
          onClick={onFinish}
        >
          {mutationPending ? 'Setting up…' : 'Finish setup'}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="pressable min-h-11 w-full"
          disabled={mutationPending}
          onClick={onBack}
        >
          Back
        </Button>
      </div>
    </>
  )
}
