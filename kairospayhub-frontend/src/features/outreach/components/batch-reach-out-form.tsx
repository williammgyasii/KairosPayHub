import { batchMessageReady } from '@/features/outreach/lib/batch-reach-out'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'

export function BatchReachOutForm({
  leads,
  subject,
  message,
  notice,
  progress,
  done,
  drafting = false,
  onSubject,
  onMessage,
  onSubmit,
}: {
  leads: { id: string; name: string }[]
  subject: string
  message: string
  notice: string
  progress: { index: number; total: number } | null
  done: boolean
  drafting?: boolean
  onSubject: (value: string) => void
  onMessage: (value: string) => void
  onSubmit: () => void
}) {
  return (
    <form
      className="flex min-h-0 flex-1 flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
    >
      <div data-testid="recipients" className="flex flex-wrap items-center gap-2 text-sm">
        <Badge className="border-blue-200 bg-blue-50 text-blue-700">To</Badge>
        {leads.map((lead) => (
          <Badge key={lead.id} className="border-violet-200 bg-violet-50 text-violet-700">
            {lead.name}
          </Badge>
        ))}
      </div>
      <label className="block text-sm">
        Subject
        <input
          aria-label="Subject"
          className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm"
          value={subject}
          onChange={(event) => onSubject(event.target.value)}
        />
      </label>
      <label className="flex min-h-0 flex-1 flex-col text-sm">
        Message
        <textarea
          aria-label="Message"
          className="mt-1 min-h-64 w-full flex-1 rounded-xl border border-input bg-background px-3 py-3 text-sm"
          value={message}
          onChange={(event) => onMessage(event.target.value)}
          placeholder={drafting ? 'Writing a draft…' : ''}
        />
      </label>
      <p className="text-sm text-muted-foreground">{'{church}'} becomes each church&apos;s name.</p>
      <Button type="submit" disabled={progress !== null || done || drafting || !batchMessageReady(subject, message)}>
        {progress ? `Sending ${progress.index + 1} of ${progress.total}` : done ? 'Sent' : 'Reach out'}
      </Button>
      {notice ? <p className="text-sm">{notice}</p> : null}
    </form>
  )
}
