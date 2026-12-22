import { loadPublicOrigins } from '#shared/utils/publicOrigins'

export function emailPublicOrigin(): string {
  const { canonical } = loadPublicOrigins()
  if (!canonical) throw new Error('Email needs BETTER_AUTH_URL')
  return canonical
}