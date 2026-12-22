import { getRequestURL, type H3Event } from 'h3'
import { loadPublicOrigins, originForRedirect } from '#shared/utils/publicOrigins'

export function redirectOrigin(event: H3Event): string {
  const loaded = loadPublicOrigins()
  const requestOrigin = getRequestURL(event, {
    xForwardedHost: true,
    xForwardedProto: true,
  }).origin
  return originForRedirect(loaded, requestOrigin)
}