export function composerSubmitState({
  isDirty,
  canSubmit,
  isSubmitting,
  mutationPending = false,
}: {
  isDirty: boolean
  canSubmit: boolean
  isSubmitting: boolean
  mutationPending?: boolean
}): {
  pending: boolean
  submitDisabled: boolean
  submitTitle: string | undefined
} {
  const pending = isSubmitting || mutationPending
  const submitDisabled = pending || !isDirty || !canSubmit
  let submitTitle: string | undefined
  if (pending) submitTitle = undefined
  else if (!isDirty) submitTitle = 'No changes'
  else if (!canSubmit) submitTitle = 'Fix validation errors'
  return { pending, submitDisabled, submitTitle }
}
