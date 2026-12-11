import { describe, expect, it } from 'vitest'
import { savedLeadQuery } from './saved-lead-query'

describe('savedLeadQuery', () => {
  it('asks for the saved page and adds a reach or outcome filter when one is chosen', () => {
    expect(savedLeadQuery({ page: 1, pageSize: 10, reach: 'all', status: 'all' })).toBe(
      '/api/outreach/churches?saved=true&page=1&pageSize=10',
    )
    expect(savedLeadQuery({ page: 2, pageSize: 10, reach: 'sent', status: 'Success' })).toBe(
      '/api/outreach/churches?saved=true&page=2&pageSize=10&reach=sent&status=Success',
    )
  })
})