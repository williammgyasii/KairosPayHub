import { useCallback, useState } from 'react'
import { isTurnstileEnabled } from '@/shared/lib/turnstile-site-key'

/** Token state for one form's `<TurnstileField {...field} />`. Tokens are single-use. */
export function useTurnstileToken() {
  const [token, setToken] = useState<string | null>(null)
  const [resetKey, setResetKey] = useState(0)
  const spend = useCallback(() => setResetKey((key) => key + 1), [])

  return {
    token,
    canSubmit: !isTurnstileEnabled() || token !== null,
    spend,
    field: { onTokenChange: setToken, resetKey },
  }
}
