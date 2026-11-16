import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { afterEach, describe, expect, it } from 'vitest'
import {
  applyTransactionFilters,
  baseTransactionQuery,
  buildTransactionFilters,
} from '#/data/query-builders'
import { accounts, categories, transactions } from '#/db/schema'
import type { Db } from '#/data/repo/db'
import { and, sql } from 'drizzle-orm'

const SCHEMA = `
CREATE TABLE categories (
  id TEXT PRIMARY KEY, name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'expense',
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX idx_categories_type_name ON categories(type, name);
CREATE TABLE payment_methods (
  id TEXT PRIMARY KEY, name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'asset',
  starting_balance REAL NOT NULL DEFAULT 0,
  closed INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TABLE transactions (
  id TEXT PRIMARY KEY, description TEXT NOT NULL, amount REAL NOT NULL,
  type TEXT NOT NULL DEFAULT 'expense', transaction_date TEXT NOT NULL,
  category_id TEXT REFERENCES categories(id),
  payment_method_id TEXT REFERENCES payment_methods(id),
  source_recurring_id TEXT, transfer_id TEXT, transfer_direction TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX idx_transactions_date ON transactions(transaction_date, created_at);
CREATE INDEX idx_transactions_date_type_amount ON transactions(transaction_date, type, amount);
CREATE INDEX idx_transactions_category ON transactions(category_id);
CREATE INDEX idx_transactions_category_date ON transactions(category_id, transaction_date);
CREATE INDEX idx_transactions_source_recurring ON transactions(source_recurring_id);
CREATE INDEX idx_transactions_account_date ON transactions(payment_method_id, transaction_date);
CREATE INDEX idx_transactions_transfer ON transactions(transfer_id);
`

const ROW_COUNT = 5_000
const OPS = 50

const openDbs: InstanceType<typeof Database>[] = []

function setup() {
  const raw = new Database(':memory:')
  raw.exec(SCHEMA)
  openDbs.push(raw)
  const db = drizzle(raw, {
    schema: { accounts, categories, transactions },
  }) as unknown as Db

  raw.prepare(`INSERT INTO categories (id, name) VALUES ('c1', 'Food'), ('c2', 'Coffee')`).run()
  raw.prepare(`INSERT INTO payment_methods (id, name) VALUES ('a1', 'Checking')`).run()

  const words = ['coffee', 'groceries', 'rent', 'salary', 'transport', 'lunch', 'gym', 'movie']
  const ins = raw.prepare(`
    INSERT INTO transactions (id, description, amount, type, transaction_date, category_id, payment_method_id)
    VALUES (?, ?, ?, 'expense', ?, ?, 'a1')
  `)
  const tx = raw.transaction((i: number) => {
    const month = (i % 24) + 1
    const day = (i % 28) + 1
    const date = `2025-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    ins.run(
      `t${i}`,
      `${words[i % words.length]} #${i}`,
      (i % 100) + 1,
      date,
      i % 10 === 0 ? 'c2' : 'c1',
    )
  })
  for (let i = 0; i < ROW_COUNT; i++) tx(i)
  return { raw, db }
}

afterEach(() => {
  while (openDbs.length) openDbs.pop()?.close()
})

/** Same aggregation summarizeTransactions performs, timed directly. */
function summarizeSearch(db: Db, q: string) {
  const conditions = buildTransactionFilters({ q })
  return db
    .select({
      income:
        sql<number>`coalesce(sum(case when ${transactions.type} = 'income' then ${transactions.amount} else 0 end), 0)`,
      expenses:
        sql<number>`coalesce(sum(case when ${transactions.type} = 'expense' then ${transactions.amount} else 0 end), 0)`,
      count: sql<number>`count(*)`,
    })
    .from(transactions)
    .leftJoin(categories, sql`${transactions.categoryId} = ${categories.id}`)
    .leftJoin(accounts, sql`${transactions.accountId} = ${accounts.id}`)
    .where(and(...conditions))
}

async function timeMsPerOp(fn: () => unknown): Promise<number> {
  for (let i = 0; i < 5; i++) await fn()
  const start = performance.now()
  for (let i = 0; i < OPS; i++) await fn()
  return (performance.now() - start) / OPS
}

describe('ledger search SQL performance', () => {
  it('returns correct rows for q=coffee', async () => {
    const { db } = setup()
    const rows = await applyTransactionFilters(baseTransactionQuery(db), {
      q: 'coffee',
    }).limit(25)
    expect(rows.length).toBe(25)
    expect(rows.every((r) => r.description.toLowerCase().includes('coffee') || r.category === 'Coffee')).toBe(true)
  })

  it('reports list query ms/op with q search over 5k rows', async () => {
    const { db } = setup()
    const ms = await timeMsPerOp(() =>
      applyTransactionFilters(baseTransactionQuery(db), { q: 'coffee' }).limit(25),
    )
    console.log(`[perf] listTransactions q='coffee' (${ROW_COUNT} rows) x${OPS}: ${ms.toFixed(3)} ms/op`)
    expect(ms).toBeGreaterThan(0)
  })

  it('reports summary query ms/op with q search over 5k rows', async () => {
    const { db } = setup()
    const ms = await timeMsPerOp(() => summarizeSearch(db, 'coffee'))
    console.log(`[perf] summarizeTransactions q='coffee' (${ROW_COUNT} rows) x${OPS}: ${ms.toFixed(3)} ms/op`)
    expect(ms).toBeGreaterThan(0)
  })
})
