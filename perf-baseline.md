# Performance baseline

Recorded 2026-11-14. Before: `94e14b3`. After: form / type / perf work on this branch.

## Reproduce

```bash
pnpm exec vitest run tests/unit/perf-formatters.test.ts tests/unit/perf-search-sql.test.ts --reporter=verbose
VITE_SITE_MODE=app pnpm build:app
pnpm exec playwright test e2e/perf.spec.ts
```

## Metrics

| Metric | Before | After | Delta |
|---|---|---|---|
| `money()` x100k | 82,693 ops/sec | 2,940,920 ops/sec | ~36x |
| `percent()` x100k | 94,729 ops/sec | 3,494,706 ops/sec | ~37x |
| `formatIsoDate()` x100k | 31,748 ops/sec | 1,268,723 ops/sec | ~40x |
| `formatYearMonth()` x100k | 31,763 ops/sec | 1,150,575 ops/sec | ~36x |
| list `q='coffee'` (5k rows) | 0.479 ms/op | 0.401 ms/op | ~16% |
| summary `q='coffee'` (5k rows) | 1.787 ms/op | 1.542 ms/op | ~14% |
| total JS | 2,501 KiB | 2,501 KiB | — |
| largest chunk | index 388 KiB | index 388 KiB | — |
| year chunk (recharts) | 364 KiB | 364 KiB | — |
| sqlite wasm | 840 KiB / 389 KiB gz | same | — |
| e2e search / URL | run `e2e/perf.spec.ts` | URL updates on blur | — |
