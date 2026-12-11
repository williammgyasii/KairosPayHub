const outcomes = ['Scouted', 'Success', 'Failure', 'Converted', 'Responded'] as const

export function SavedLeadFilters({
  unsentCount,
  sentCount,
  reach,
  status,
  onReach,
  onStatus,
}: {
  unsentCount: number
  sentCount: number
  reach: 'all' | 'unsent' | 'sent'
  status: string
  onReach: (reach: 'unsent' | 'sent') => void
  onStatus: (status: string) => void
}) {
  return (
    <div className="mt-6 flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <FilterMetric
          label="Not sent"
          value={unsentCount}
          pressed={reach === 'unsent'}
          ariaLabel="Show invites not sent"
          onClick={() => onReach('unsent')}
        />
        <FilterMetric
          label="Sent"
          value={sentCount}
          pressed={reach === 'sent'}
          ariaLabel="Show sent invites"
          onClick={() => onReach('sent')}
        />
      </div>
      <label className="flex items-center gap-2 text-sm">
        Outcome
        <select
          aria-label="Outcome"
          className="h-10 rounded-xl border border-input bg-background px-3"
          value={status}
          onChange={(event) => onStatus(event.target.value)}
        >
          <option value="all">All</option>
          {outcomes.map((outcome) => (
            <option key={outcome} value={outcome}>
              {outcome}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

function FilterMetric({
  label,
  value,
  pressed,
  ariaLabel,
  onClick,
}: {
  label: string
  value: number
  pressed: boolean
  ariaLabel: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      aria-pressed={pressed}
      onClick={onClick}
      className={`rounded-lg border bg-card px-4 py-4 text-left ${pressed ? 'border-primary' : ''}`}
    >
      <span className="block text-sm text-muted-foreground">{label}</span>
      <span className="mt-1 block text-3xl font-semibold">{value}</span>
    </button>
  )
}
