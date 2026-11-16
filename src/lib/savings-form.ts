import type { SavingsGoalRow } from '#/lib/types'
import { ValidationError } from '#/lib/errors'
import {
  parseNonNegativeAmount,
  parsePositiveAmount,
} from '#/lib/finance'
import { exceedsRemaining } from '#/lib/savings'

export type SavingsFormState = {
  name: string
  targetAmount: string
  currentAmount: string
  targetDate: string
  categoryId: string
}

export type SavingsGoalMutationVars = {
  editingId: string | null
  name: string
  targetAmount: number
  currentAmount: number
  targetDate: string | null
  categoryId: string | null
}

export type FundGoalFormState = {
  goalId: string
  amount: string
}

export type FundGoalMutationVars = {
  goalId: string
  amount: number
  remaining: number
}

export type ContributeFormState = {
  amount: string
}

export type ContributeMutationVars = {
  goalId: string
  amount: number
  remaining: number
}

/** SelectField sentinel for “no income category”. */
export const SAVINGS_CATEGORY_NONE = '__none__'

export function emptySavingsForm(): SavingsFormState {
  return {
    name: '',
    targetAmount: '',
    currentAmount: '',
    targetDate: '',
    categoryId: SAVINGS_CATEGORY_NONE,
  }
}

export function formFromGoal(goal: SavingsGoalRow): SavingsFormState {
  return {
    name: goal.name,
    targetAmount: String(goal.targetAmount),
    currentAmount: String(goal.currentAmount),
    targetDate: goal.targetDate ?? '',
    categoryId: goal.categoryId ?? SAVINGS_CATEGORY_NONE,
  }
}

export function toSavingsGoalVars(
  value: SavingsFormState,
  editingId: string | null,
): SavingsGoalMutationVars {
  const name = value.name.trim()
  if (!name) throw new ValidationError('Enter a goal name')
  const targetAmount = parsePositiveAmount(
    value.targetAmount,
    'Enter a target amount greater than 0',
  )
  const currentAmount = value.currentAmount.trim()
    ? parseNonNegativeAmount(
        value.currentAmount,
        'Current amount must be 0 or more',
      )
    : 0
  const categoryId =
    !value.categoryId || value.categoryId === SAVINGS_CATEGORY_NONE
      ? null
      : value.categoryId
  return {
    editingId,
    name,
    targetAmount,
    currentAmount,
    targetDate: value.targetDate || null,
    categoryId,
  }
}

export function emptyFundGoalForm(): FundGoalFormState {
  return { goalId: '', amount: '' }
}

export function toFundGoalVars(
  value: FundGoalFormState,
  remaining: number,
): FundGoalMutationVars {
  const goalId = value.goalId.trim()
  if (!goalId) throw new ValidationError('Choose a savings goal')
  const amount = parsePositiveAmount(value.amount)
  if (exceedsRemaining(amount, remaining)) {
    throw new ValidationError('Amount is more than this goal still needs')
  }
  return { goalId, amount, remaining }
}

export function emptyContributeForm(): ContributeFormState {
  return { amount: '' }
}

export function contributeFormFromRemaining(remaining: number): ContributeFormState {
  return { amount: remaining > 0 ? String(remaining) : '' }
}

export function toContributeVars(
  value: ContributeFormState,
  goalId: string,
  remaining: number,
): ContributeMutationVars {
  const amount = parsePositiveAmount(value.amount)
  if (exceedsRemaining(amount, remaining)) {
    throw new ValidationError('Amount is more than this goal still needs')
  }
  return { goalId, amount, remaining }
}
