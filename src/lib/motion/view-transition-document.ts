export type ViewTransitionDocument = Document & {
  startViewTransition?: (cb: () => void) => ViewTransition
  activeViewTransition?: ViewTransition | null
}

export function asViewTransitionDocument(
  doc: Document = document,
): ViewTransitionDocument {
  return doc
}
