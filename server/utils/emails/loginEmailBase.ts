export function loginEmailBase(baseUrl: string | undefined, authUrl: string | undefined): string {
  const raw = String(baseUrl || authUrl || '').trim().replace(/\/+$/, '')
  if (!raw) throw new Error('Login email needs NUXT_BASEURL or BETTER_AUTH_URL')
  let parsed: URL
  try {
    parsed = new URL(raw)
  } catch {
    throw new Error('Login email base must be an http(s) URL')
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Login email base must be an http(s) URL')
  }
  return parsed.origin
}
