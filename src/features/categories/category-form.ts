import type { CategoryRow, CategoryType } from '#/lib/types'

export type CategoryFormState = {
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
