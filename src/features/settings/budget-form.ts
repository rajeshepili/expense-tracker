import {
  monthBudgetMatchesDefault,
  parseDisplayCurrency,
  parseNonNegativeAmount,
} from '#/lib/finance'

export type BudgetFormState = {
  currency: string
  defaultBudget: string
  monthBudget: string
}

export type BudgetMutationVars = {
  yearMonth: string
  currency: string
  defaultBudget: number
  monthBudget: number
}

export function emptyBudgetForm(): BudgetFormState {
  return {
    currency: 'USD',
    defaultBudget: '',
    monthBudget: '',
  }
}

export function formFromOverview(input: {
  currency: string
  defaultBudget: number
  monthBudget: number
}): BudgetFormState {
  return {
    currency: input.currency.trim().toUpperCase() || 'USD',
    defaultBudget: String(input.defaultBudget),
    monthBudget: String(input.monthBudget),
  }
}

export function toBudgetVars(
  value: BudgetFormState,
  yearMonth: string,
): BudgetMutationVars {
  return {
    yearMonth,
    currency: parseDisplayCurrency(value.currency),
    defaultBudget: parseNonNegativeAmount(
      value.defaultBudget,
      'Enter a valid default budget (0 or more)',
    ),
    monthBudget: parseNonNegativeAmount(
      value.monthBudget,
      'Enter a valid budget for this month (0 or more)',
    ),
  }
}

export function shouldClearMonthBudget(vars: BudgetMutationVars): boolean {
  return monthBudgetMatchesDefault(vars.monthBudget, vars.defaultBudget)
}
