import { describe, expect, it, vi } from 'vitest'
import {
  batchMessageReady,
  fillChurchName,
  leadCanBeSelected,
  pageSelectionState,
  reachOutInOrder,
  togglePageSelection,
  toggleSelected,
} from './batch-reach-out'

const hope = { id: 'hope', name: 'Hope Church', email: 'hope@example.com', sentAt: null }
const life = { id: 'life', name: 'New Life', email: 'life@example.com', sentAt: null }
const grace = { id: 'grace', name: 'Grace Chapel', email: 'grace@example.com', sentAt: '2026-01-01T00:00:00Z' }

describe('fillChurchName', () => {
  it('replaces every church token and leaves a subject without one unchanged', () => {
    expect(fillChurchName('Hello {church}, {church} is invited', 'Hope Church')).toBe(
      'Hello Hope Church, Hope Church is invited',
    )
    expect(fillChurchName('A note from KairosPayHub', 'Hope Church')).toBe('A note from KairosPayHub')
  })
})

describe('batchMessageReady', () => {
  it('requires a subject and a church token in the message', () => {
    expect(batchMessageReady('Hello', 'Welcome {church}')).toBe(true)
    expect(batchMessageReady('Hello', 'Welcome there')).toBe(false)
    expect(batchMessageReady('   ', 'Welcome {church}')).toBe(false)
  })
})

describe('saved lead selection', () => {
  it('appends a reachable church and ignores one already reached', () => {
    expect(leadCanBeSelected(grace)).toBe(false)
    expect(toggleSelected([], hope)).toEqual([hope])
    expect(toggleSelected([hope], grace)).toEqual([hope])
    expect(toggleSelected([hope], hope)).toEqual([])
  })

  it('selects the current page in table order and keeps churches from another page', () => {
    const selected = togglePageSelection([hope], [life, grace], true)
    expect(selected.map((lead) => lead.id)).toEqual(['hope', 'life'])
    expect(pageSelectionState(selected, [life, grace])).toBe('all')
    expect(togglePageSelection(selected, [life, grace], false).map((lead) => lead.id)).toEqual(['hope'])
  })
})

describe('reachOutInOrder', () => {
  it('fills the church name and stops when a send fails', async () => {
    const sent: string[] = []
    const result = await reachOutInOrder(
      [hope, life, grace],
      { subject: 'Hello {church}', body: 'Dear {church}' },
      { hope: 'key-hope', life: 'key-life', grace: 'key-grace' },
      async (lead, message, key) => {
        sent.push(`${lead.id}:${message.subject}:${message.body}:${key}`)
        if (lead.id === 'life') throw new Error('mailbox down')
      },
    )

    expect(sent).toEqual([
      'hope:Hello Hope Church:Dear Hope Church:key-hope',
      'life:Hello New Life:Dear New Life:key-life',
    ])
    expect(result.sent.map((lead) => lead.id)).toEqual(['hope'])
    expect(result.failed?.lead.id).toBe('life')
    expect(result.failed?.message).toBe('mailbox down')
  })

  it('reports which send is in flight before it starts', async () => {
    const progress: string[] = []
    await reachOutInOrder([hope, life], { subject: 'Hi', body: 'Dear {church}' }, { hope: 'a', life: 'b' }, async () => {}, (index, total) =>
      progress.push(`${index + 1}/${total}`),
    )
    expect(progress).toEqual(['1/2', '2/2'])
  })
})
