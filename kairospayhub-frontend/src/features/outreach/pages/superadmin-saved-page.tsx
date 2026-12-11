import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import {
  batchMessageReady,
  leadCanBeSelected,
  pageSelectionState,
  reachOutInOrder,
  togglePageSelection,
  toggleSelected,
} from '@/features/outreach/lib/batch-reach-out'
import { operatorGet, operatorPatch, operatorPost } from '@/features/outreach/lib/operator-session'
import { OperatorShell } from '@/features/outreach/components/operator-shell'
import { BatchReachOutForm } from '@/features/outreach/components/batch-reach-out-form'
import { MessagePanel } from '@/features/outreach/components/message-panel'
import { SavedLeadFilters } from '@/features/outreach/components/saved-lead-filters'
import { SearchLeadsTable, type SearchLead } from '@/features/outreach/components/search-leads-table'
import { savedLeadQuery } from '@/features/outreach/lib/saved-lead-query'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Modal } from '@/shared/ui/modal'
import { InlineSpinner } from '@/shared/ui/spinner'

type SavedPageResult = {
  churches: SearchLead[]
  totalCount: number
  page: number
  pageSize: number
  unsentCount?: number
  sentCount?: number
}

export function SuperadminSavedPage() {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [reach, setReach] = useState<'all' | 'unsent' | 'sent'>('all')
  const [status, setStatus] = useState('all')
  const [listVersion, setListVersion] = useState(0)
  const [rows, setRows] = useState<SearchLead[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [unsentCount, setUnsentCount] = useState(0)
  const [sentCount, setSentCount] = useState(0)
  const [openLead, setOpenLead] = useState<SearchLead | null>(null)
  const [draftLead, setDraftLead] = useState<SearchLead | null>(null)
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [notice, setNotice] = useState('')
  const [drafting, setDrafting] = useState(false)
  const [sent, setSent] = useState(false)
  const [sending, setSending] = useState(false)
  const [sendKey, setSendKey] = useState('')
  const [instruction, setInstruction] = useState('')
  const [selected, setSelected] = useState<SearchLead[]>([])
  const [batch, setBatch] = useState<SearchLead[] | null>(null)
  const [batchKeys, setBatchKeys] = useState<Record<string, string>>({})
  const [batchProgress, setBatchProgress] = useState<{ index: number; total: number } | null>(null)
  const [batchDone, setBatchDone] = useState(false)
  const draftRequest = useRef(0)

  async function openMessage(lead: SearchLead) {
    const request = ++draftRequest.current
    setBatch(null)
    setDraftLead(lead)
    setSubject('')
    setMessage('')
    setNotice('')
    setSent(false)
    setSending(false)
    setSendKey(crypto.randomUUID())
    setInstruction('')
    setDrafting(true)
    try {
      const draft = await operatorPost<{ subject: string; body: string }>(
        `/api/outreach/churches/${lead.id}/draft`,
        {},
      )
      if (request !== draftRequest.current) return
      setSubject(draft.subject)
      setMessage(draft.body)
    } catch (error) {
      if (request !== draftRequest.current) return
      setNotice(error instanceof Error ? error.message : 'A draft could not be written.')
    } finally {
      if (request === draftRequest.current) setDrafting(false)
    }
  }

  function applyStatus(id: string, status: string) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, status } : row)))
    setOpenLead((current) => (current && current.id === id ? { ...current, status } : current))
  }

  async function revise() {
    if (!draftLead || instruction.trim().length === 0) return
    setNotice('')
    setDrafting(true)
    try {
      const draft = await operatorPost<{ subject: string; body: string }>(
        `/api/outreach/churches/${draftLead.id}/draft`,
        { instruction, subject, body: message },
      )
      setSubject(draft.subject)
      setMessage(draft.body)
      setInstruction('')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'A draft could not be written.')
    } finally {
      setDrafting(false)
    }
  }

  async function reachOut() {
    if (!draftLead || sending || sent) return
    setNotice('')
    setSending(true)
    try {
      const result = await operatorPost<{ sentAt?: string }>(
        `/api/outreach/churches/${draftLead.id}/messages`,
        { subject, body: message },
        { idempotencyKey: sendKey },
      )
      const sentAt = result?.sentAt ?? new Date().toISOString()
      const reached = { sentAt, sentSubject: subject, sentBody: message }
      setRows((current) => current.map((row) => (row.id === draftLead.id ? { ...row, ...reached } : row)))
      setOpenLead((current) => (current && current.id === draftLead.id ? { ...current, ...reached } : current))
      setSent(true)
      setListVersion((version) => version + 1)
      toast.success(`Sent to ${draftLead.email}. A reply comes back to your inbox.`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'The email could not be sent.')
    } finally {
      setSending(false)
    }
  }

  async function openBatch() {
    const next = selected.filter(leadCanBeSelected)
    if (next.length === 0) return
    const request = ++draftRequest.current
    const keys: Record<string, string> = {}
    for (const lead of next) keys[lead.id] = crypto.randomUUID()
    setBatchKeys(keys)
    setBatch(next)
    setDraftLead(null)
    setSubject('')
    setMessage('')
    setNotice('')
    setSent(false)
    setBatchDone(false)
    setBatchProgress(null)
    setDrafting(true)
    try {
      const draft = await operatorPost<{ subject: string; body: string }>(
        `/api/outreach/churches/${next[0].id}/draft`,
        { template: true },
      )
      if (request !== draftRequest.current) return
      setSubject(draft.subject)
      setMessage(draft.body)
    } catch (error) {
      if (request !== draftRequest.current) return
      setNotice(error instanceof Error ? error.message : 'A draft could not be written.')
    } finally {
      if (request === draftRequest.current) setDrafting(false)
    }
  }

  async function reachOutBatch() {
    if (!batch || batchProgress || batchDone || !batchMessageReady(subject, message)) return
    setNotice('')
    const result = await reachOutInOrder(
      batch,
      { subject, body: message },
      batchKeys,
      async (lead, filled, key) => {
        const sentResult = await operatorPost<{ sentAt?: string }>(
          `/api/outreach/churches/${lead.id}/messages`,
          filled,
          { idempotencyKey: key },
        )
        const sentAt = sentResult?.sentAt ?? new Date().toISOString()
        const reached = { sentAt, sentSubject: filled.subject, sentBody: filled.body }
        setRows((current) => current.map((row) => (row.id === lead.id ? { ...row, ...reached } : row)))
        setOpenLead((current) => (current && current.id === lead.id ? { ...current, ...reached } : current))
      },
      (index, total) => setBatchProgress({ index, total }),
    )
    const sentIds = new Set(result.sent.map((lead) => lead.id))
    setSelected((current) => current.filter((lead) => !sentIds.has(lead.id)))
    setBatch((current) => (current ? current.filter((lead) => !sentIds.has(lead.id)) : current))
    setBatchProgress(null)
    if (result.sent.length > 0) setListVersion((version) => version + 1)
    if (result.failed) {
      toast.error(`${result.failed.lead.name}: ${result.failed.message}`)
      return
    }
    setBatchDone(true)
    const count = result.sent.length
    toast.success(`Sent to ${count} ${count === 1 ? 'church' : 'churches'}. A reply comes back to your inbox.`)
  }

  async function mark(status: 'Success' | 'Failure' | 'Converted') {
    if (!openLead) return
    await operatorPatch(`/api/outreach/churches/${openLead.id}`, { status })
    applyStatus(openLead.id, status)
  }

  useEffect(() => {
    let cancelled = false
    operatorGet<SavedPageResult>(savedLeadQuery({ page, pageSize, reach, status }))
      .then((result) => {
        if (cancelled) return
        setRows(result.churches.map((church) => ({ ...church, saved: true })))
        setTotalCount(result.totalCount)
        setUnsentCount(result.unsentCount ?? 0)
        setSentCount(result.sentCount ?? 0)
      })
      .catch(() => {
        if (!cancelled) setRows([])
      })
    return () => {
      cancelled = true
    }
  }, [page, pageSize, reach, status, listVersion])

  return (
    <OperatorShell>
      <main>
        <h1 className="text-page-title">Saved leads</h1>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">Churches you kept from a search.</p>
          {selected.filter(leadCanBeSelected).length > 0 ? (
            <Button type="button" onClick={() => void openBatch()}>
              Reach out ({selected.filter(leadCanBeSelected).length})
            </Button>
          ) : null}
        </div>
        <SavedLeadFilters
          unsentCount={unsentCount}
          sentCount={sentCount}
          reach={reach}
          status={status}
          onReach={(next) => {
            setReach((current) => (current === next ? 'all' : next))
            setPage(1)
          }}
          onStatus={(next) => {
            setStatus(next)
            setPage(1)
          }}
        />
        <div className="mt-6">
          <SearchLeadsTable
            rows={rows}
            page={page}
            pageSize={pageSize}
            totalCount={totalCount}
            onPageChange={setPage}
            onPageSizeChange={(next) => {
              setPageSize(next)
              setPage(1)
            }}
            onOpen={setOpenLead}
            onMessage={(lead) => void openMessage(lead)}
            showStatus
            selection={{
              isSelected: (id) => selected.some((lead) => lead.id === id),
              canSelect: leadCanBeSelected,
              onToggle: (lead) => setSelected((current) => toggleSelected(current, lead)),
              onTogglePage: (select) => setSelected((current) => togglePageSelection(current, rows, select)),
              pageState: pageSelectionState(selected, rows),
            }}
          />
        </div>
        <Modal open={openLead !== null} onOpenChange={(open) => !open && setOpenLead(null)} title={openLead?.name ?? 'Lead'}>
          {openLead ? (
            <>
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="text-muted-foreground">Email</dt>
                <dd>{openLead.email}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">State</dt>
                <dd>{openLead.state || 'Unknown'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">City</dt>
                <dd>{openLead.city || 'Unknown'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Reached</dt>
                <dd>{openLead.sentAt ? 'Yes' : 'Not yet'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Outcome</dt>
                <dd>{openLead.status || 'Scouted'}</dd>
              </div>
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => void mark('Success')}>
                Success
              </Button>
              <Button type="button" variant="outline" onClick={() => void mark('Failure')}>
                Failure
              </Button>
              <Button type="button" variant="outline" onClick={() => void mark('Converted')}>
                Converted
              </Button>
            </div>
            </>
          ) : null}
        </Modal>
        <MessagePanel
          open={draftLead !== null || batch !== null}
          onOpenChange={(open) => {
            if (open) return
            draftRequest.current += 1
            setDraftLead(null)
            setBatch(null)
          }}
          title={
            batch
              ? batchDone
                ? 'Message sent'
                : `Message ${batch.length} ${batch.length === 1 ? 'church' : 'churches'}`
              : draftLead
                ? `Message ${draftLead.name}`
                : 'Message'
          }
        >
          {batch ? (
            <BatchReachOutForm
              leads={batch}
              subject={subject}
              message={message}
              notice={notice}
              progress={batchProgress}
              done={batchDone}
              drafting={drafting}
              onSubject={setSubject}
              onMessage={setMessage}
              onSubmit={() => void reachOutBatch()}
            />
          ) : null}
          {draftLead ? (
            <div className="flex h-full flex-col gap-4">
              <form
                className="flex min-h-0 flex-1 flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault()
                  void reachOut()
                }}
              >
                <div data-testid="recipient" className="flex items-center gap-2 text-sm">
                  <Badge className="border-blue-200 bg-blue-50 text-blue-700">To</Badge>
                  <Badge className="min-w-0 truncate border-violet-200 bg-violet-50 text-violet-700">{draftLead.email}</Badge>
                </div>
                <label className="block text-sm">
                  Subject
                  <input
                    aria-label="Subject"
                    className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm"
                    value={subject}
                    onChange={(event) => setSubject(event.target.value)}
                  />
                </label>
                <label className="flex min-h-0 flex-1 flex-col text-sm">
                  Message
                  <textarea
                    aria-label="Message"
                    className="mt-1 min-h-64 w-full flex-1 rounded-xl border border-input bg-background px-3 py-3 text-sm"
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    placeholder={drafting ? 'Writing a draft…' : ''}
                  />
                </label>
                <Button type="submit" disabled={drafting || sending || sent || message.trim().length === 0}>
                  <AnimatePresence mode="wait" initial={false}>
                    {sending ? (
                      <motion.span
                        key="sending"
                        className="inline-flex items-center gap-2"
                        initial={{ y: 8, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: -8, opacity: 0 }}
                      >
                        <InlineSpinner />
                        Sending…
                      </motion.span>
                    ) : sent ? (
                      <motion.span
                        key="sent"
                        initial={{ y: 8, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: -8, opacity: 0 }}
                      >
                        Sent
                      </motion.span>
                    ) : (
                      <motion.span
                        key="reach"
                        initial={{ y: 8, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: -8, opacity: 0 }}
                      >
                        Reach out
                      </motion.span>
                    )}
                  </AnimatePresence>
                </Button>
              </form>
              <div className="flex gap-2">
                <input
                  aria-label="Revise"
                  className="h-11 min-w-0 flex-1 rounded-full border border-input bg-background px-4 text-sm"
                  placeholder="Ask for a change, like make it shorter"
                  value={instruction}
                  onChange={(event) => setInstruction(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter') return
                    event.preventDefault()
                    void revise()
                  }}
                />
                <Button type="button" variant="outline" disabled={drafting || instruction.trim().length === 0} onClick={() => void revise()}>
                  Revise
                </Button>
              </div>
              {notice ? <p className="text-sm">{notice}</p> : null}
            </div>
          ) : null}
        </MessagePanel>
      </main>
    </OperatorShell>
  )
}
