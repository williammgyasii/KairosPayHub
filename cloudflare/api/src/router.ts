/** Paths the .NET container serves. Must match `assets.run_worker_first` in wrangler.jsonc. */
export const API_ROUTE_PATTERNS = [
  '/health',
  '/api',
  '/api/*',
  '/auth',
  '/auth/*',
  '/hubs',
  '/hubs/*',
]

export function isApiRequest(pathname: string): boolean {
  return API_ROUTE_PATTERNS.some((pattern) =>
    pattern.endsWith('/*')
      ? pathname.startsWith(pattern.slice(0, -1))
      : pathname === pattern,
  )
}
