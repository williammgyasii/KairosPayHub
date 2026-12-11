export function savedLeadQuery({
  page,
  pageSize,
  reach,
  status,
}: {
  page: number
  pageSize: number
  reach: 'all' | 'unsent' | 'sent'
  status: string
}) {
  const params = new URLSearchParams({
    saved: 'true',
    page: String(page),
    pageSize: String(pageSize),
  })
  if (reach !== 'all') params.set('reach', reach)
  if (status !== 'all') params.set('status', status)
  return `/api/outreach/churches?${params}`
}
