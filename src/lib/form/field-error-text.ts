export function fieldErrorText(errors: unknown[]): string | null {
  const messages = errors
    .map((error) => {
      if (typeof error === 'string') return error
      if (
        error &&
        typeof error === 'object' &&
        'message' in error &&
        typeof error.message === 'string'
      ) {
        return error.message
      }
      return null
    })
    .filter((message): message is string => Boolean(message))

  if (messages.length === 0) return null
  return [...new Set(messages)].join(', ')
}
