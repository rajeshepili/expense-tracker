import { useEffect, useState } from 'react'
import { Download, HardDrive } from 'lucide-react'
import { toast } from 'sonner'
import { Alert, AlertDescription, AlertTitle } from '#/components/ui/alert'
import { Button } from '#/components/ui/button'
import { downloadBackup } from '#/data/backup'
import {
  dismissBackupReminder,
  formatLastExportLabel,
  getLastExportAt,
  hideBackupReminderForever,
  shouldShowBackupReminder,
} from '#/lib/backup'
import { getErrorMessage } from '#/lib/errors'
import { cn } from 'cn'


export function LocalDataCallout({ className }: { className?: string }) {
  return (
    <Alert className={cn('bg-muted/40', className)}>
      <HardDrive />
      <AlertTitle>Data stays in this browser</AlertTitle>
      <AlertDescription>
        <ul className="list-disc space-y-1.5 pl-4 leading-relaxed">
          <li>
            Prefer{' '}
            <span className="font-medium text-foreground">Chrome on Android</span>{' '}
            or Chrome / Edge / Brave on desktop — avoid private / incognito if
            you want the ledger to stick.
          </li>
          <li>
            On Android Chrome, use{' '}
            <span className="font-medium text-foreground">
              Install app / Add to Home Screen
            </span>{' '}
            for a home-screen shortcut. Desktop and phone keep separate local
            copies unless you export and restore.
          </li>
          <li>
            Clearing site data, switching browsers, or closing a private window
            can erase the ledger.
          </li>
          <li>
            Use{' '}
            <span className="font-medium text-foreground">
              Backup → Export backup
            </span>{' '}
            for a recoverable{' '}
            <code className="text-[0.85em]">.sqlite3</code> file.
          </li>
        </ul>
      </AlertDescription>
    </Alert>
  )
}

/** Time-boxed Overview reminder when an export is overdue — not permanent. */
export function BackupReminder({ className }: { className?: string }) {
  const [open, setOpen] = useState(false)
  const [phase, setPhase] = useState<'in' | 'out'>('in')
  const [pending, setPending] = useState(false)
  const [lastLabel, setLastLabel] = useState(() =>
    formatLastExportLabel(getLastExportAt()),
  )

  useEffect(() => {
    if (shouldShowBackupReminder()) {
      setPhase('in')
      setOpen(true)
    }
  }, [])

  function closeReminder() {
    setPhase('out')
    window.setTimeout(() => setOpen(false), 160)
  }

  if (!open) return null

  return (
    <Alert
      className={cn(
        'bg-muted/40',
        className,
        phase === 'out' && 'dismiss-fade-out',
      )}
    >
      <Download />
      <AlertTitle>Download a backup</AlertTitle>
      <AlertDescription>
        <p>
          Data lives only in this browser. {lastLabel}. Export a{' '}
          <code className="text-[0.85em]">.sqlite3</code> file you can restore
          later.
        </p>
        <div className="mt-1.5 flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => {
              dismissBackupReminder()
              closeReminder()
            }}
          >
            Later
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={pending}
            className="text-muted-foreground"
            onClick={() => {
              hideBackupReminderForever()
              closeReminder()
            }}
          >
            Don&apos;t show again
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={pending}
            onClick={() => {
              setPending(true)
              void downloadBackup()
                .then(() => {
                  setLastLabel(formatLastExportLabel(getLastExportAt()))
                  closeReminder()
                  toast.success('Backup exported')
                })
                .catch((err: unknown) => {
                  toast.error(getErrorMessage(err, 'Could not create backup'))
                })
                .finally(() => setPending(false))
            }}
          >
            <Download data-icon="inline-start" />
            {pending ? 'Exporting…' : 'Export'}
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  )
}
