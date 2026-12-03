export function emailPublicOrigin(): string {
  const raw = String(process.env['BETTER_AUTH_URL'] || '').trim().replace(/\/+$/, '')
  if (!raw) throw new Error('Email needs BETTER_AUTH_URL')
  let parsed: URL
  try {
    parsed = new URL(raw)
  } catch {
    throw new Error('Email base must be an http(s) URL')
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Email base must be an http(s) URL')
  }
  return parsed.origin
}
