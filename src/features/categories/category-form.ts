import type { CategoryRow, CategoryType } from '#/lib/types'
import { ValidationError } from '#/lib/errors'

export type CategoryFormState = {
  name: string
  type: CategoryType
}

export type CategoryMutationVars = {
  editingId: string | null
  name: string
  type: CategoryType
}

export function emptyForm(): CategoryFormState {
  return {
    name: '',
    type: 'expense',
  }
}

export function formFromRow(row: CategoryRow): CategoryFormState {
  return { name: row.name, type: row.type }
}

export function toCategoryVars(
  value: CategoryFormState,
  editingId: string | null,
): CategoryMutationVars {
  const name = value.name.trim()
  if (!name) throw new ValidationError('Enter a category name')
  return {
    editingId,
    name,
    type: value.type,
  }
}
