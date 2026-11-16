import type { AccountRow, AccountType } from '#/lib/types'
import { ValidationError } from '#/lib/errors'
import { parseNonNegativeAmount } from '#/lib/finance'

export type FormState = {
  name: string
  type: AccountType
  startingBalance: string
}

export type AccountMutationVars = {
  editingId: string | null
  name: string
  type: AccountType
  startingBalance: number
}

export const emptyForm = (): FormState => ({
  name: '',
  type: 'asset',
  startingBalance: '0',
})

export function formFromRow(row: AccountRow): FormState {
  return {
    name: row.name,
    type: row.type,
    startingBalance: String(row.startingBalance),
  }
}

export function typeLabel(type: AccountType) {
  return type === 'liability' ? 'Liability' : 'Asset'
}

export function toAccountVars(
  value: FormState,
  editingId: string | null,
): AccountMutationVars {
  const name = value.name.trim()
  if (!name) throw new ValidationError('Enter an account name')
  const startingBalance = parseNonNegativeAmount(
    value.startingBalance,
    'Starting balance must be a number',
  )
  return {
    editingId,
    name,
    type: value.type,
    startingBalance,
  }
}
