export type PublicOrigins = {
  canonical: string
  trusted: string[]
}

function assertHttpOrigin(
  raw: string,
  kind: 'canonical' | 'trusted',
): string {
  let parsed: URL
  try {
    parsed = new URL(raw)
  } catch {
    if (kind === 'canonical') {
      throw new Error('Email base must be an http(s) URL')
    }
    throw new Error(`BETTER_AUTH_TRUSTED_ORIGINS entry "${raw}" must be an http(s) origin`)
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    if (kind === 'canonical') {
      throw new Error('Email base must be an http(s) URL')
    }
    throw new Error(`BETTER_AUTH_TRUSTED_ORIGINS entry "${raw}" must be an http(s) origin`)
  }
  if (parsed.username || parsed.password) {
    if (kind === 'canonical') {
      throw new Error('BETTER_AUTH_URL must not include credentials')
    }
    throw new Error(`BETTER_AUTH_TRUSTED_ORIGINS entry "${raw}" must be an http(s) origin`)
  }
  if (parsed.hostname.includes('*')) {
    if (kind === 'canonical') {
      throw new Error('BETTER_AUTH_URL must not use a wildcard host')
    }
    throw new Error(`BETTER_AUTH_TRUSTED_ORIGINS entry "${raw}" must be an http(s) origin`)
  }
  if (parsed.hostname.includes(':')) {
    throw new Error('IPv6 origins are not supported')
  }
  return parsed.origin
}

export function loadPublicOrigins(): PublicOrigins {
  const rawCanonical = String(process.env['BETTER_AUTH_URL'] || '').trim().replace(/\/+$/, '')

  let canonical = ''
  if (rawCanonical) {
    canonical = assertHttpOrigin(rawCanonical, 'canonical')
  }

  const rawTrusted = process.env['BETTER_AUTH_TRUSTED_ORIGINS']
  let trusted: string[] = []
  if (rawTrusted != null && rawTrusted.trim() !== '') {
    if (!canonical) {
      throw new Error('BETTER_AUTH_URL is required when BETTER_AUTH_TRUSTED_ORIGINS is set')
    }
    const seen = new Set<string>([canonical])
    for (const entry of rawTrusted.split(',')) {
      const trimmed = entry.trim()
      if (!trimmed) continue
      const origin = assertHttpOrigin(trimmed, 'trusted')
      if (!seen.has(origin)) {
        seen.add(origin)
        trusted.push(origin)
      }
    }
  }

  return { canonical, trusted }
}

export function allowedOrigins(loaded: PublicOrigins): string[] {
  if (!loaded.canonical) return []
  return [loaded.canonical, ...loaded.trusted]
}

export function allowedHosts(loaded: PublicOrigins): string[] {
  const hosts: string[] = []
  const seen = new Set<string>()
  for (const origin of allowedOrigins(loaded)) {
    const parsed = new URL(origin)
    const host = parsed.port ? `${parsed.hostname}:${parsed.port}` : parsed.hostname
    if (!seen.has(host)) {
      seen.add(host)
      hosts.push(host)
    }
  }
  return hosts
}

export function originForRedirect(loaded: PublicOrigins, requestOrigin: string): string {
  if (!loaded.canonical) return ''
  if (allowedOrigins(loaded).includes(requestOrigin)) {
    return requestOrigin
  }
  return loaded.canonical
}