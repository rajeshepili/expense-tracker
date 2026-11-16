import { cloneElement, isValidElement, useEffect, useRef } from 'react'
import type { ReactNode, ForwardedRef } from 'react'
import { Button } from '#/components/ui/button'
import { useIsMobile } from '#/hooks/use-media-query'
import { FieldError } from '#/components/ui/field'
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalDescription,
  ResponsiveModalFooter,
  ResponsiveModalHeader,
  ResponsiveModalTitle,
  ResponsiveModalTrigger,
} from '#/components/ui/responsive-modal'

type TriggerElement = React.ReactElement<{
  ref?: ForwardedRef<HTMLButtonElement>
  type?: 'button' | 'submit' | 'reset'
}>

function isTriggerElement(node: ReactNode): node is TriggerElement {
  return isValidElement(node)
}

type ComposerFormModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  trigger?: TriggerElement
  title: string
  description?: string
  pending?: boolean
  submitDisabled?: boolean
  /** Native title on the submit button (e.g. "No changes"). */
  submitTitle?: string
  submitLabel?: string
  pendingLabel?: string
  cancelLabel?: string
  /** Hide the primary submit button (Cancel only). */
  hideSubmit?: boolean
  submitVariant?: 'default' | 'destructive'
  error?: string | null
  onSubmit?: () => void
  /** Read-only viewer: dismiss button only, no Save. */
  mode?: 'form' | 'view'
  children: ReactNode
  contentClassName?: string
}

function focusFirstInput(content: HTMLElement | null) {
  if (!content) return
  const input = content.querySelector<
    HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
  >(
    'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled])',
  )
  input?.focus()
}

export function ComposerFormModal({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  pending = false,
  submitDisabled = false,
  submitTitle,
  submitLabel = 'Save',
  pendingLabel = 'Saving…',
  cancelLabel = 'Cancel',
  hideSubmit = false,
  submitVariant = 'default',
  error,
  onSubmit,
  mode = 'form',
  children,
  contentClassName = 'sm:max-w-md',
}: ComposerFormModalProps) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const wasOpen = useRef(open)
  const pendingRef = useRef(pending)
  pendingRef.current = pending
  const isMobile = useIsMobile()

  // Focus first input on dialogs only — phone Vaul drawers shove off-screen
  // if focused mid-animation (vaul#503). Tablet+ uses dialogs.
  useEffect(() => {
    if (open && !wasOpen.current && !isMobile) {
      requestAnimationFrame(() => {
        focusFirstInput(contentRef.current)
      })
    }
    wasOpen.current = open
  }, [open, isMobile])

  const handleOpenChange = (nextOpen: boolean) => {
    // Block dismiss while a write is in flight (Esc / overlay / Cancel).
    if (!nextOpen && pendingRef.current) return
    if (!nextOpen && triggerRef.current) {
      setTimeout(() => triggerRef.current?.focus(), 0)
    }
    onOpenChange(nextOpen)
  }

  const triggerButton = trigger ? (
    <ResponsiveModalTrigger asChild>
      {isTriggerElement(trigger)
        ? cloneElement(trigger, {
            ref: triggerRef,
            type: 'button',
          })
        : trigger}
    </ResponsiveModalTrigger>
  ) : null

  return (
    <ResponsiveModal open={open} onOpenChange={handleOpenChange}>
      {triggerButton}
      <ResponsiveModalContent ref={contentRef} className={contentClassName}>
        {mode === 'view' ? (
          <>
            <ResponsiveModalHeader>
              <ResponsiveModalTitle>{title}</ResponsiveModalTitle>
              {description ? (
                <ResponsiveModalDescription>
                  {description}
                </ResponsiveModalDescription>
              ) : null}
            </ResponsiveModalHeader>
            {children}
            <ResponsiveModalFooter>
              <Button
                type="button"
                className="w-full sm:w-auto"
                onClick={() => handleOpenChange(false)}
              >
                Dismiss
              </Button>
            </ResponsiveModalFooter>
          </>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              onSubmit?.()
            }}
          >
            <ResponsiveModalHeader>
              <ResponsiveModalTitle>{title}</ResponsiveModalTitle>
              {description ? (
                <ResponsiveModalDescription>
                  {description}
                </ResponsiveModalDescription>
              ) : null}
            </ResponsiveModalHeader>
            {children}
            {error ? (
              <FieldError className="px-0 pt-2">{error}</FieldError>
            ) : null}
            <ResponsiveModalFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={pending}
              >
                {cancelLabel}
              </Button>
              {hideSubmit ? null : (
                <Button
                  type="submit"
                  variant={submitVariant}
                  disabled={pending || submitDisabled}
                  title={submitTitle}
                >
                  {pending ? pendingLabel : submitLabel}
                </Button>
              )}
            </ResponsiveModalFooter>
          </form>
        )}
      </ResponsiveModalContent>
    </ResponsiveModal>
  )
}
