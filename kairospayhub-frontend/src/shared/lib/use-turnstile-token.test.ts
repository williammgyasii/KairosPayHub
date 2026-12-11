import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useTurnstileToken } from '@/shared/lib/use-turnstile-token'

const enabled = vi.hoisted(() => ({ value: true }))

vi.mock('@/shared/lib/turnstile-site-key', () => ({
  isTurnstileEnabled: () => enabled.value,
}))

describe('useTurnstileToken', () => {
  it('WHEN Turnstile is on and no token yet THEN the form cannot submit', () => {
    enabled.value = true
    const { result } = renderHook(() => useTurnstileToken())

    expect(result.current.canSubmit).toBe(false)
  })

  it('WHEN the widget hands over a token THEN the form can submit', () => {
    enabled.value = true
    const { result } = renderHook(() => useTurnstileToken())

    act(() => result.current.field.onTokenChange('cf-token'))

    expect(result.current.token).toBe('cf-token')
    expect(result.current.canSubmit).toBe(true)
  })

  it('WHEN a submit attempt spends the token THEN the field gets a new reset key', () => {
    enabled.value = true
    const { result } = renderHook(() => useTurnstileToken())
    const before = result.current.field.resetKey

    act(() => result.current.spend())

    expect(result.current.field.resetKey).toBe(before + 1)
  })

  it('WHEN Turnstile is off (local dev) THEN the form can submit without a token', () => {
    enabled.value = false
    const { result } = renderHook(() => useTurnstileToken())

    expect(result.current.canSubmit).toBe(true)
  })
})
