import { randomBytes } from 'node:crypto'
import { resolveCcRedirectUri } from '#server/utils/constantContact'

const OAUTH_STATE_COOKIE = 'cc_oauth_state'
const AUTHORIZE_URL = 'https://authz.constantcontact.com/oauth2/default/v1/authorize'

export default defineEventHandler(async (event) => {
  const session = await auth.api.getSession({
    headers: event.headers,
  })
  if (!session?.user || session.user.role !== 'admin') {
    throw createError({
      statusCode: 401,
      statusMessage: 'Unauthorized',
    })
  }

  const runtime = useRuntimeConfig()
  const clientId = String(runtime.ccClientId ?? '')
  const redirectUri = resolveCcRedirectUri(runtime)

  if (!clientId || !redirectUri) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Constant Contact OAuth is not configured',
    })
  }

  const state = randomBytes(32).toString('hex')
  setCookie(event, OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 600,
    secure: process.env.NODE_ENV === 'production',
  })

  const authorizeUrl = new URL(AUTHORIZE_URL)
  authorizeUrl.searchParams.set('client_id', clientId)
  authorizeUrl.searchParams.set('redirect_uri', redirectUri)
  authorizeUrl.searchParams.set('response_type', 'code')
  authorizeUrl.searchParams.set('scope', 'contact_data offline_access')
  authorizeUrl.searchParams.set('state', state)

  return sendRedirect(event, authorizeUrl.toString())
})
