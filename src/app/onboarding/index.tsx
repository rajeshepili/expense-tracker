import { useEffect, useId, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ModeToggle } from '#/app/mode-toggle'
import { COMMON_EXPENSE_CATEGORIES } from '#/data/category-presets'
import { APP_NAME } from '#/lib/brand'
import { getErrorMessage } from '#/lib/errors'
import {
  parseDisplayCurrency,
  parseNonNegativeAmount,
} from '#/lib/finance'
import { animateWizardStep } from '#/lib/motion'
import type { AccountType, CategoryType } from '#/lib/types'
import { clearFromMktParam, fromMarketingHandoff, stepMeta } from './shared'
import type { WizardStep } from './shared'
import { AccountStep } from './steps/account'
import { CategoriesStep } from './steps/categories'
import type { CustomOnboardingCategory } from './steps/categories'
import { MoneyStep } from './steps/money'
import { WelcomeStep } from './steps/welcome'

export function OnboardingScreen({
  onComplete,
  storageReady = true,
}: {
  onComplete: () => void
  /** False until SQLite has finished opening (early-paint onboarding). */
  storageReady?: boolean
}) {
  const queryClient = useQueryClient()
  const [fromMkt] = useState(() => fromMarketingHandoff())
  const [step, setStep] = useState<WizardStep>(() =>
    fromMarketingHandoff() ? 'money' : 'welcome',
  )
  const [direction, setDirection] = useState<'forward' | 'back'>('forward')
  const panelRef = useRef<HTMLDivElement>(null)
  const headingId = useId()

  const [currency, setCurrency] = useState('USD')
  const [budget, setBudget] = useState('2500')
  const [accountName, setAccountName] = useState('Checking')
  const [accountType, setAccountType] = useState<AccountType>('asset')
  const [startingBalance, setStartingBalance] = useState('0')
  const [selectedExpenses, setSelectedExpenses] = useState<string[]>([])
  const [customCategories, setCustomCategories] = useState<
    CustomOnboardingCategory[]
  >([])
  const [restoreError, setRestoreError] = useState<string | null>(null)
  const [restorePending, setRestorePending] = useState(false)
  const [sampleError, setSampleError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (fromMkt) clearFromMktParam()
  }, [fromMkt])

  useEffect(() => {
    const el = panelRef.current
    if (!el) return
    animateWizardStep(el, direction)
    const focusable = el.querySelector<HTMLElement>(
      'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    )
    focusable?.focus({ preventScroll: true })
  }, [step, direction])

  const sampleMutation = useMutation({
    mutationFn: async () => {
      const { loadSampleData } = await import('#/data/repo/settings')
      return loadSampleData({ budget: 2500, currency: 'USD' })
    },
    onSuccess: async () => {
      const { afterOnboarding, invalidateAfter } = await import(
        '#/lib/query/invalidation'
      )
      await invalidateAfter(queryClient, afterOnboarding)
      onComplete()
    },
    onError: (err) => {
      setSampleError(getErrorMessage(err, 'Could not load sample data'))
    },
  })

  const mutation = useMutation({
    mutationFn: async () => {
      const amount = parseNonNegativeAmount(
        budget,
        'Enter a valid monthly budget (0 or more)',
      )
      const code = parseDisplayCurrency(currency)
      const balance = parseNonNegativeAmount(
        startingBalance,
        'Enter a valid starting balance (0 or more)',
      )
      const name = accountName.trim()
      if (!name) throw new Error('Enter an account name')

      const { completeOnboarding } = await import('#/data/repo/settings')
      const customExpenses = customCategories
        .filter((c) => c.type === 'expense')
        .map((c) => c.name)
      const customIncomes = customCategories
        .filter((c) => c.type === 'income')
        .map((c) => c.name)
      const expenseNames = [
        ...new Set([...selectedExpenses, ...customExpenses]),
      ]

      await completeOnboarding({
        budget: amount,
        currency: code,
        primaryAccount: {
          name,
          type: accountType,
          startingBalance: balance,
        },
        expenseCategoryNames: expenseNames,
        incomeCategoryNames: customIncomes,
      })
    },
    onSuccess: async () => {
      const { afterOnboarding, invalidateAfter } = await import(
        '#/lib/query/invalidation'
      )
      await invalidateAfter(queryClient, afterOnboarding)
      onComplete()
    },
  })

  function go(next: WizardStep, dir: 'forward' | 'back') {
    setDirection(dir)
    setStep(next)
  }

  function toggleExpense(name: string) {
    setSelectedExpenses((current) =>
      current.includes(name)
        ? current.filter((item) => item !== name)
        : [...current, name],
    )
  }

  function selectCommon() {
    setSelectedExpenses([...COMMON_EXPENSE_CATEGORIES])
  }

  function addCustomCategory(category: {
    name: string
    type: CategoryType
  }): string | null {
    const name = category.name.trim()
    if (!name) return 'Enter a category name'
    if (category.type === 'expense') {
      if (selectedExpenses.includes(name)) {
        return `“${name}” is already selected`
      }
      if (
        customCategories.some((c) => c.type === 'expense' && c.name === name)
      ) {
        return `“${name}” already exists for expense`
      }
    } else {
      if (name === 'Income') {
        return 'Income is always included'
      }
      if (
        customCategories.some((c) => c.type === 'income' && c.name === name)
      ) {
        return `“${name}” already exists for income`
      }
    }
    setCustomCategories((current) => [...current, { name, type: category.type }])
    return null
  }

  function removeCustomCategory(category: CustomOnboardingCategory) {
    setCustomCategories((current) =>
      current.filter(
        (c) => !(c.name === category.name && c.type === category.type),
      ),
    )
  }

  async function onRestoreFile(file: File | undefined) {
    if (!file) return
    setRestoreError(null)
    setRestorePending(true)
    try {
      const { restoreBackup } = await import('#/data/backup')
      await restoreBackup(file)
    } catch (err) {
      setRestorePending(false)
      setRestoreError(getErrorMessage(err, 'Could not restore backup'))
    }
  }

  const { index: stepIndex, total: stepTotal } = stepMeta(step, fromMkt)

  return (
    <div className="mx-auto flex min-h-full w-full max-w-lg flex-col px-4 pb-10 pt-[max(1rem,var(--safe-top))]">
      <header className="flex items-center justify-between gap-3 py-3">
        <span className="brand-wordmark text-sm font-semibold tracking-tight text-foreground">
          {APP_NAME}
        </span>
        <ModeToggle />
      </header>

      <p className="mb-4 text-xs text-muted-foreground" aria-live="polite">
        Step {stepIndex} of {stepTotal}
      </p>

      <div
        ref={panelRef}
        className="flex flex-1 flex-col gap-6"
        aria-labelledby={headingId}
      >
        {step === 'welcome' ? (
          <WelcomeStep
            headingId={headingId}
            restorePending={restorePending}
            samplePending={sampleMutation.isPending}
            storageReady={storageReady}
            restoreError={restoreError}
            sampleError={sampleError}
            onContinue={() => go('money', 'forward')}
            onExploreSample={() => {
              setSampleError(null)
              sampleMutation.mutate()
            }}
            onRestoreClick={() => fileInputRef.current?.click()}
          />
        ) : null}

        {step === 'money' ? (
          <MoneyStep
            headingId={headingId}
            fromMkt={fromMkt}
            currency={currency}
            budget={budget}
            restorePending={restorePending}
            storageReady={storageReady}
            restoreError={restoreError}
            onCurrencyChange={setCurrency}
            onBudgetChange={setBudget}
            onContinue={() => go('account', 'forward')}
            onBack={() => go('welcome', 'back')}
            onRestoreClick={() => fileInputRef.current?.click()}
          />
        ) : null}

        {step === 'account' ? (
          <AccountStep
            headingId={headingId}
            currency={currency}
            accountName={accountName}
            accountType={accountType}
            startingBalance={startingBalance}
            onAccountNameChange={setAccountName}
            onAccountTypeChange={setAccountType}
            onStartingBalanceChange={setStartingBalance}
            onContinue={() => go('categories', 'forward')}
            onBack={() => go('money', 'back')}
          />
        ) : null}

        {step === 'categories' ? (
          <CategoriesStep
            headingId={headingId}
            selectedExpenses={selectedExpenses}
            customCategories={customCategories}
            mutationPending={mutation.isPending || !storageReady}
            mutationError={
              mutation.isError
                ? getErrorMessage(mutation.error, 'Could not finish setup')
                : null
            }
            onToggleExpense={toggleExpense}
            onSelectCommon={selectCommon}
            onClear={() => {
              setSelectedExpenses([])
              setCustomCategories([])
            }}
            onAddCustom={addCustomCategory}
            onRemoveCustom={removeCustomCategory}
            onFinish={() => {
              if (!storageReady) return
              mutation.mutate()
            }}
            onBack={() => go('account', 'back')}
          />
        ) : null}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".sqlite3,.db,application/x-sqlite3,application/octet-stream"
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          void onRestoreFile(file)
        }}
      />
    </div>
  )
}
