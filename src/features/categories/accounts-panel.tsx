import { useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { ConfirmDeleteDialog } from '#/features/shared/confirm-delete-dialog'
import { Button } from '#/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '#/components/ui/card'
import { FieldGroup } from '#/components/ui/field'
import { ComposerFormModal } from '#/features/shared/composer-form-modal'
import {
  closeAccount,
  createAccount,
  deleteAccount,
  getSettings,
  listAccountsWithBalances,
  updateAccount,
} from '#/data/repository'
import { getErrorMessage, makeMutationErrorHandler } from '#/lib/errors'
import { money } from '#/lib/finance'
import { useComposer } from '#/hooks/use-composer'
import { composerSubmitState, useAppForm } from '#/lib/form'
import {
  afterAccountWrite,
  invalidateAfter,
} from '#/lib/query/invalidation'
import { queryKeys } from '#/lib/query/keys'
import type { AccountRow } from '#/lib/types'
import { toast } from 'sonner'
import {
  emptyForm,
  formFromRow,
  toAccountVars
  
} from './account-form'
import type {AccountMutationVars} from './account-form';
import { AccountDetailSheet } from './account-detail-sheet'
import { AccountsList } from './accounts-lists'

export function AccountsPanel() {
  const queryClient = useQueryClient()
  const [deleting, setDeleting] = useState<AccountRow | null>(null)
  const [closing, setClosing] = useState<AccountRow | null>(null)
  const {
    editing,
    composerOpen,
    saveError,
    setSaveError,
    openCreate,
    openEdit,
    reset,
    bindOpenChange,
  } = useComposer<AccountRow>()
  const editingRef = useRef(editing)
  editingRef.current = editing

  const accountsQuery = useQuery({
    queryKey: queryKeys.accountsUsage,
    queryFn: listAccountsWithBalances,
  })
  const settingsQuery = useQuery({
    queryKey: queryKeys.settings,
    queryFn: getSettings,
  })
  const currency = settingsQuery.data?.currency ?? 'USD'

  const saveMutation = useMutation({
    mutationFn: async (vars: AccountMutationVars) => {
      if (vars.editingId) {
        await updateAccount(vars.editingId, {
          name: vars.name,
          type: vars.type,
          startingBalance: vars.startingBalance,
        })
      } else {
        await createAccount({
          name: vars.name,
          type: vars.type,
          startingBalance: vars.startingBalance,
        })
      }
    },
    onSuccess: async () => {
      await invalidateAfter(queryClient, afterAccountWrite)
    },
    onError: makeMutationErrorHandler(setSaveError, 'Could not save'),
  })

  const form = useAppForm({
    defaultValues: emptyForm(),
    onSubmit: async ({ value }) => {
      if (saveMutation.isPending) return
      setSaveError(null)
      try {
        const vars = toAccountVars(value, editingRef.current?.id ?? null)
        await saveMutation.mutateAsync(vars)
        form.reset(emptyForm())
        reset()
      } catch (error) {
        setSaveError(getErrorMessage(error, 'Could not save'))
      }
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!deleting) throw new Error('No account selected')
      await deleteAccount(deleting.id)
    },
    onSuccess: async () => {
      await invalidateAfter(queryClient, afterAccountWrite)
      setDeleting(null)
    },
  })

  const closeMutation = useMutation({
    mutationFn: async () => {
      if (!closing) throw new Error('No account selected')
      await closeAccount(closing.id)
    },
    onSuccess: async () => {
      await invalidateAfter(queryClient, afterAccountWrite)
      setClosing(null)
      toast.success('Account closed')
    },
  })

  const reopenMutation = useMutation({
    mutationFn: async (row: AccountRow) => {
      await updateAccount(row.id, { closed: false })
    },
    onSuccess: async () => {
      await invalidateAfter(queryClient, afterAccountWrite)
      toast.success('Account reopened')
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error, 'Could not reopen account'))
    },
  })

  const rows = accountsQuery.data ?? []
  const [detailId, setDetailId] = useState<string | null>(null)
  const detailItem = useMemo(
    () => (detailId ? (rows.find((row) => row.id === detailId) ?? null) : null),
    [detailId, rows],
  )
  const typeLocked =
    Boolean(editing) &&
    ((editing?.transactionCount ?? 0) > 0 || (editing?.recurringCount ?? 0) > 0)

  function handleOpenCreate() {
    saveMutation.reset()
    form.reset(emptyForm())
    openCreate()
  }

  function handleOpenEdit(row: AccountRow) {
    saveMutation.reset()
    form.reset(formFromRow(row))
    openEdit(row)
  }

  return (
    <>
      <Card className="shrink-0 gap-0 py-0">
        <CardHeader className="border-b py-3">
          <CardTitle className="text-base">Accounts</CardTitle>
          <CardDescription>
            Balances for cash, cards, and bank accounts.
          </CardDescription>
          <div className="pt-1">
            <form.Subscribe
              selector={(state) =>
                [
                  state.isDirty,
                  state.canSubmit,
                  state.isSubmitting,
                ] as const
              }
            >
              {([isDirty, canSubmit, isSubmitting]) => {
                const submit = composerSubmitState({
                  isDirty,
                  canSubmit,
                  isSubmitting,
                  mutationPending: saveMutation.isPending,
                })
                return (
                  <ComposerFormModal
                    open={composerOpen}
                    onOpenChange={bindOpenChange(() => saveMutation.reset(), {
                      blockWhilePending: () =>
                        saveMutation.isPending || isSubmitting,
                    })}
                    trigger={
                      <Button size="sm" onClick={handleOpenCreate}>
                        <Plus data-icon="inline-start" />
                        Add account
                      </Button>
                    }
                    title={editing ? 'Edit account' : 'Add account'}
                    description="Starting balance is the amount before ledger entries."
                    pending={submit.pending}
                    submitDisabled={submit.submitDisabled}
                    submitTitle={submit.submitTitle}
                    error={saveError}
                    onSubmit={() => void form.handleSubmit()}
                  >
                    <FieldGroup className="gap-4 py-2">
                      <form.AppField
                        name="name"
                        validators={{
                          onChange: ({ value }) =>
                            value.trim()
                              ? undefined
                              : 'Enter an account name',
                        }}
                      >
                        {(field) => (
                          <field.TextField
                            label="Name"
                            id="account-name"
                            placeholder="Checking…"
                            className="min-h-11 md:min-h-9"
                          />
                        )}
                      </form.AppField>
                      <form.AppField name="type">
                        {(field) => (
                          <field.SelectField
                            label="Type"
                            id="account-type"
                            disabled={typeLocked}
                            className="min-h-11 w-full md:min-h-9"
                            options={[
                              { value: 'asset', label: 'Asset' },
                              { value: 'liability', label: 'Liability' },
                            ]}
                          />
                        )}
                      </form.AppField>
                      {typeLocked ? (
                        <p className="text-xs text-muted-foreground">
                          Type can’t change while this account has transactions
                          or bills.
                        </p>
                      ) : null}
                      <form.AppField name="startingBalance">
                        {(field) => (
                          <field.AmountField
                            label="Starting balance"
                            id="account-starting-balance"
                            currency={currency}
                            kind="balance"
                            className="min-h-11 md:min-h-9"
                          />
                        )}
                      </form.AppField>
                    </FieldGroup>
                  </ComposerFormModal>
                )
              }}
            </form.Subscribe>
          </div>
        </CardHeader>
        <CardContent className="px-0 pb-1">
          <AccountsList
            rows={rows}
            currency={currency}
            onOpenDetail={(row) => setDetailId(row.id)}
          />
        </CardContent>
      </Card>

      <AccountDetailSheet
        item={detailItem}
        open={detailId !== null}
        onOpenChange={(open) => {
          if (!open) setDetailId(null)
        }}
        currency={currency}
        onEdit={handleOpenEdit}
        onClose={(row) => {
          closeMutation.reset()
          setClosing(row)
        }}
        onReopen={(row) => {
          reopenMutation.reset()
          reopenMutation.mutate(row)
        }}
        onDelete={(row) => {
          deleteMutation.reset()
          setDeleting(row)
        }}
      />

      <ConfirmDeleteDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleting(null)
            deleteMutation.reset()
          }
        }}
        title={`Delete “${deleting?.name ?? 'account'}”?`}
        description="This cannot be undone."
        pending={deleteMutation.isPending}
        error={deleteMutation.error?.message ?? null}
        onConfirm={() => deleteMutation.mutate()}
      />

      <ConfirmDeleteDialog
        open={Boolean(closing)}
        onOpenChange={(open) => {
          if (!open) {
            setClosing(null)
            closeMutation.reset()
          }
        }}
        title={`Close “${closing?.name ?? 'account'}”?`}
        description={
          closing
            ? `Balance must be zero to close. Current balance: ${money(closing.balance, currency)}.`
            : 'Balance must be zero to close.'
        }
        confirmLabel="Close"
        pendingLabel="Closing…"
        pending={closeMutation.isPending}
        error={closeMutation.error?.message ?? null}
        onConfirm={() => closeMutation.mutate()}
      />
    </>
  )
}
