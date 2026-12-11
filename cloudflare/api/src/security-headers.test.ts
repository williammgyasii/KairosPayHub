/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { applySecurityHeaders, SECURITY_HEADERS } from './security-headers'

const FRONTEND_HEADERS_FILE = fileURLToPath(
  new URL('../../../kairospayhub-frontend/public/_headers', import.meta.url),
)

function readAllPathsBlock(file: string): Record<string, string> {
  const lines = readFileSync(file, 'utf8').split('\n')
  const start = lines.findIndex((line: string) => line.trim() === '/*')
  const headers: Record<string, string> = {}

  for (const line of lines.slice(start + 1)) {
    if (!/^\s+\S/.test(line)) break
    const separator = line.indexOf(':')
    headers[line.slice(0, separator).trim()] = line.slice(separator + 1).trim()
  }

  return headers
}

describe('applySecurityHeaders', () => {
  it('adds standard hardening headers', () => {
    const response = applySecurityHeaders(new Response('ok', { status: 200 }))

    expect(response.headers.get('Strict-Transport-Security')).toContain('max-age=31536000')
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff')
    expect(response.headers.get('X-Frame-Options')).toBe('DENY')
    expect(response.headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin')
    expect(response.headers.get('Content-Security-Policy-Report-Only')).toContain(
      'challenges.cloudflare.com',
    )
  })
})

describe('static asset headers', () => {
  it('WHEN the frontend files are served without the Worker THEN _headers gives them the same security headers as API responses', () => {
    expect(readAllPathsBlock(FRONTEND_HEADERS_FILE)).toEqual(SECURITY_HEADERS)
  })
})
