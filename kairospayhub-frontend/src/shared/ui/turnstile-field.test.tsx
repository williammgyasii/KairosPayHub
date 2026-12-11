import { render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TurnstileField } from '@/shared/ui/turnstile-field'

vi.mock('@/shared/lib/turnstile-site-key', () => ({
  turnstileSiteKey: () => '1x00000000000000000000AA',
  isTurnstileEnabled: () => true,
}))

describe('TurnstileField', () => {
  const turnstile = {
    render: vi.fn(() => 'widget-1'),
    reset: vi.fn(),
    remove: vi.fn(),
  }

  beforeEach(() => {
    window.turnstile = turnstile
  })

  afterEach(() => {
    vi.clearAllMocks()
    delete window.turnstile
  })

  it('WHEN a submit attempt finishes and the page stays open THEN the spent token is cleared and the widget resets', async () => {
    const onTokenChange = vi.fn()
    const { rerender } = render(
      <TurnstileField action="login" onTokenChange={onTokenChange} resetKey={0} />,
    )
    await waitFor(() => expect(turnstile.render).toHaveBeenCalledTimes(1))
    onTokenChange.mockClear()

    rerender(<TurnstileField action="login" onTokenChange={onTokenChange} resetKey={1} />)

    expect(turnstile.reset).toHaveBeenCalledWith('widget-1')
    expect(onTokenChange).toHaveBeenCalledWith(null)
    expect(turnstile.render).toHaveBeenCalledTimes(1)
  })

  it('WHEN the form first renders THEN the widget is not reset', async () => {
    render(<TurnstileField action="login" onTokenChange={vi.fn()} resetKey={0} />)
    await waitFor(() => expect(turnstile.render).toHaveBeenCalledTimes(1))

    expect(turnstile.reset).not.toHaveBeenCalled()
  })
})
