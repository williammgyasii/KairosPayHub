/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { API_ROUTE_PATTERNS, isApiRequest } from './router'

const WRANGLER_CONFIG = fileURLToPath(new URL('../wrangler.jsonc', import.meta.url))
const FRONTEND_REDIRECTS = fileURLToPath(
  new URL('../../../kairospayhub-frontend/public/_redirects', import.meta.url),
)

const config = JSON.parse(readFileSync(WRANGLER_CONFIG, 'utf8'))
const production = config.env.production

describe('isApiRequest', () => {
  it.each(['/health', '/api', '/api/churches', '/auth/login', '/hubs/notifications'])(
    'WHEN the path is %s THEN the container handles it',
    (pathname) => {
      expect(isApiRequest(pathname)).toBe(true)
    },
  )

  it.each(['/', '/dashboard', '/assets/index-a1b2.js', '/apiary'])(
    'WHEN the path is %s THEN static assets handle it',
    (pathname) => {
      expect(isApiRequest(pathname)).toBe(false)
    },
  )
})

describe('single Worker with static assets', () => {
  it('WHEN a request matches an API path THEN the Worker runs before assets', () => {
    expect(production.assets.run_worker_first).toEqual(API_ROUTE_PATTERNS)
  })

  it('WHEN the Worker deploys THEN it uploads the frontend build', () => {
    expect(production.assets.directory).toBe('../../kairospayhub-frontend/dist')
    expect(production.assets.binding).toBe('ASSETS')
  })

  it('WHEN a page route has no file THEN index.html is served', () => {
    expect(production.assets.not_found_handling).toBe('single-page-application')
  })

  it('WHEN the frontend is served THEN Pages is no longer in the path', () => {
    expect(production.vars.PAGES_ORIGIN).toBeUndefined()
  })

  it('WHEN the build has a /* _redirects proxy rule THEN JS and CSS would return index.html, so no _redirects file ships', () => {
    expect(existsSync(FRONTEND_REDIRECTS)).toBe(false)
  })
})
