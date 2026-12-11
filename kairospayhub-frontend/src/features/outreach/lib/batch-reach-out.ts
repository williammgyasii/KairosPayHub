export const CHURCH_TOKEN = '{church}'

export function fillChurchName(template: string, churchName: string) {
  return template.split(CHURCH_TOKEN).join(churchName)
}

export function batchMessageReady(subject: string, body: string) {
  return subject.trim().length > 0 && body.includes(CHURCH_TOKEN)
}

export function leadCanBeSelected(lead: { sentAt?: string | null }) {
  return !lead.sentAt
}

export function toggleSelected<T extends { id: string; sentAt?: string | null }>(selected: T[], lead: T) {
  if (!leadCanBeSelected(lead)) return selected
  return selected.some((row) => row.id === lead.id) ? selected.filter((row) => row.id !== lead.id) : [...selected, lead]
}

export function togglePageSelection<T extends { id: string; sentAt?: string | null }>(
  selected: T[],
  pageRows: T[],
  select: boolean,
) {
  const reachable = pageRows.filter(leadCanBeSelected)
  if (!select) {
    const drop = new Set(reachable.map((row) => row.id))
    return selected.filter((row) => !drop.has(row.id))
  }
  const ids = new Set(selected.map((row) => row.id))
  return [...selected, ...reachable.filter((row) => !ids.has(row.id))]
}

export function pageSelectionState<T extends { id: string; sentAt?: string | null }>(
  selected: T[],
  pageRows: T[],
): 'none' | 'some' | 'all' {
  const reachable = pageRows.filter(leadCanBeSelected)
  if (reachable.length === 0) return 'none'
  const ids = new Set(selected.map((row) => row.id))
  const count = reachable.filter((row) => ids.has(row.id)).length
  if (count === 0) return 'none'
  if (count === reachable.length) return 'all'
  return 'some'
}

export async function reachOutInOrder<T extends { id: string; name: string }>(
  leads: T[],
  template: { subject: string; body: string },
  keys: Record<string, string>,
  send: (lead: T, message: { subject: string; body: string }, key: string) => Promise<void>,
  onProgress?: (index: number, total: number) => void,
) {
  const sent: T[] = []
  for (let index = 0; index < leads.length; index += 1) {
    const lead = leads[index]
    onProgress?.(index, leads.length)
    try {
      await send(
        lead,
        {
          subject: fillChurchName(template.subject, lead.name),
          body: fillChurchName(template.body, lead.name),
        },
        keys[lead.id],
      )
      sent.push(lead)
    } catch (error) {
      return {
        sent,
        failed: {
          lead,
          message: error instanceof Error ? error.message : 'The email could not be sent.',
        },
      }
    }
  }
  return { sent, failed: null }
}
