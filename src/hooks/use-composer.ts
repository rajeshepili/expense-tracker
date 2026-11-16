import { useState } from 'react'

/**
 * Dialog lifecycle for composers — Form owns values/dirty via TanStack Form.
 * `saveError` is for mutation/transport errors only.
 */
export type ComposerChrome<TEditing> = {
  editing: TEditing | null
  saveError: string | null
  composerOpen: boolean
  setEditing: (row: TEditing | null) => void
  setSaveError: (error: string | null) => void
  setComposerOpen: (open: boolean) => void
  openCreate: () => void
  openEdit: (row: TEditing) => void
  reset: () => void
  bindOpenChange: (
    onClose?: () => void,
    options?: { blockWhilePending?: () => boolean },
  ) => (open: boolean) => void
}

export function useComposer<TEditing = unknown>(): ComposerChrome<TEditing> {
  const [editing, setEditing] = useState<TEditing | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [composerOpen, setComposerOpen] = useState(false)

  function openCreate() {
    setEditing(null)
    setSaveError(null)
    setComposerOpen(true)
  }

  function openEdit(row: TEditing) {
    setEditing(row)
    setSaveError(null)
    setComposerOpen(true)
  }

  function reset() {
    setEditing(null)
    setSaveError(null)
    setComposerOpen(false)
  }

  function bindOpenChange(
    onClose?: () => void,
    options?: { blockWhilePending?: () => boolean },
  ) {
    return (open: boolean) => {
      if (!open && options?.blockWhilePending?.()) return
      if (!open) {
        reset()
        onClose?.()
      } else {
        setComposerOpen(true)
      }
    }
  }

  return {
    editing,
    saveError,
    composerOpen,
    setEditing,
    setSaveError,
    setComposerOpen,
    openCreate,
    openEdit,
    reset,
    bindOpenChange,
  }
}
