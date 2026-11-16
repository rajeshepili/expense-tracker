import type { Db } from './repository'
import { and, eq, desc, sql, gte, lt } from 'drizzle-orm'
import type { SQL } from 'drizzle-orm'
import {
  transactions,
  categories,
  accounts,
  recurringExpenses,
  monthlyBudgets,
  savingsGoals,
} from '#/db/schema'
import { isYearMonth, yearMonthRange } from '#/lib/finance'
import type { TransactionType } from '#/lib/types'
import {
  transactionSelect,
  recurringSelect,
  savingsGoalSelect,
} from './selectors'

export type TransactionFilterShape = {
  month?: string
  categoryId?: string
  paymentMethodId?: string
  accountId?: string
  type?: TransactionType
  q?: string
}

export function buildTransactionFilters(
  filters: TransactionFilterShape = {},
): SQL[] {
  const conditions: SQL[] = []

  if (filters.month && filters.month !== 'all' && isYearMonth(filters.month)) {
    const { from, to } = yearMonthRange(filters.month)
    conditions.push(gte(transactions.transactionDate, from))
    conditions.push(lt(transactions.transactionDate, to))
  }
  if (filters.categoryId) {
    conditions.push(eq(transactions.categoryId, filters.categoryId))
  }
  const accountFilter = filters.accountId ?? filters.paymentMethodId
  if (accountFilter) {
    conditions.push(eq(transactions.accountId, accountFilter))
  }
  if (filters.type) {
    conditions.push(eq(transactions.type, filters.type))
  }
  const needle = filters.q?.trim().toLowerCase()
  if (needle) {
    const pattern = `%${needle}%`
    if (needle.length <= 2) {
      conditions.push(sql`lower(${transactions.description}) like ${pattern}`)
    } else {
      conditions.push(
        sql`(lower(${transactions.description}) like ${pattern} or lower(coalesce(${categories.name}, '')) like ${pattern} or lower(coalesce(${accounts.name}, '')) like ${pattern})`,
      )
    }
  }
  return conditions
}

export function baseTransactionQuery(db: Db, opts: { withJoins: false }): ReturnType<typeof buildTransactionQueryNoJoins>
export function baseTransactionQuery(db: Db, opts?: { withJoins?: true }): ReturnType<typeof buildTransactionQueryWithJoins>
export function baseTransactionQuery(db: Db, opts: { withJoins?: boolean } = {}) {
  return opts.withJoins === false
    ? buildTransactionQueryNoJoins(db)
    : buildTransactionQueryWithJoins(db)
}

function buildTransactionQueryWithJoins(db: Db) {
  return db
    .select(transactionSelect)
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .leftJoin(accounts, eq(transactions.accountId, accounts.id))
    .orderBy(desc(transactions.transactionDate), desc(transactions.createdAt))
}

function buildTransactionQueryNoJoins(db: Db) {
  return db
    .select(transactionSelect)
    .from(transactions)
    .orderBy(desc(transactions.transactionDate), desc(transactions.createdAt))
}

type WhereCapable = { where: (condition: SQL) => unknown }

export function applyTransactionFilters<TQuery extends WhereCapable>(
  query: TQuery,
  filters: TransactionFilterShape = {},
): TQuery {
  const conditions = buildTransactionFilters(filters)
  if (conditions.length === 0) return query
  return query.where(and(...conditions) as SQL) as TQuery
}

export function baseRecurringQuery(db: Db) {
  return db
    .select(recurringSelect)
    .from(recurringExpenses)
    .innerJoin(categories, eq(recurringExpenses.categoryId, categories.id))
    .leftJoin(accounts, eq(recurringExpenses.accountId, accounts.id))
}

export function baseSavingsGoalQuery(db: Db) {
  return db
    .select(savingsGoalSelect)
    .from(savingsGoals)
    .leftJoin(categories, eq(savingsGoals.categoryId, categories.id))
}

export function monthBudgetQuery(db: Db, yearMonth: string) {
  return db
    .select()
    .from(monthlyBudgets)
    .where(eq(monthlyBudgets.yearMonth, yearMonth))
}

/** Signed per-account delta (join `accounts` on `transactions.accountId`). */
function accountDeltaSumSql() {
  return sql<number>`sum(
    case
      when ${transactions.type} = 'transfer' then
        case when ${accounts.type} = 'asset'
          then case when ${transactions.transferDirection} = 'in' then ${transactions.amount} else -${transactions.amount} end
          else case when ${transactions.transferDirection} = 'out' then ${transactions.amount} else -${transactions.amount} end
        end
      else
        case when ${accounts.type} = 'asset'
          then case when ${transactions.type} = 'income' then ${transactions.amount} else -${transactions.amount} end
          else case when ${transactions.type} = 'income' then -${transactions.amount} else ${transactions.amount} end
        end
    end
  )`
}

export function accountDeltasQuery(db: Db) {
  return db
    .select({
      accountId: transactions.accountId,
      delta: accountDeltaSumSql().mapWith(Number),
    })
    .from(transactions)
    .innerJoin(accounts, eq(transactions.accountId, accounts.id))
    .where(sql`${transactions.accountId} is not null`)
    .groupBy(transactions.accountId)
}
