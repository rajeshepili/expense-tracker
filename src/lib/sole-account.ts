export function soleAccountId(
  accounts: ReadonlyArray<{ id: string }>,
): string | null {
  return accounts.length === 1 ? (accounts[0]?.id ?? null) : null
}

export function canTransferBetweenAccounts(
  accounts: ReadonlyArray<{ id: string }>,
): boolean {
  return accounts.length >= 2
}
