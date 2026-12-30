import { exchangeAuthorizationCode, resolveCcRedirectUri } from '#server/utils/constantContact'

const OAUTH_STATE_COOKIE = 'cc_oauth_state'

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

  const query = getQuery(event)
  const code = typeof query.code === 'string' ? query.code : ''
  const state = typeof query.state === 'string' ? query.state : ''
  const cookieState = getCookie(event, OAUTH_STATE_COOKIE)

  deleteCookie(event, OAUTH_STATE_COOKIE, { path: '/' })

  if (!code || !state || !cookieState || state !== cookieState) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Invalid OAuth state',
    })
  }

  const runtime = useRuntimeConfig()
  const redirectUri = resolveCcRedirectUri(runtime)

  try {
    await exchangeAuthorizationCode(code, redirectUri)
  } catch (error) {
    console.error('[cc/callback] token exchange failed', error)
    throw createError({
      statusCode: 502,
      statusMessage: 'Failed to connect Constant Contact',
    })
  }

  return sendRedirect(event, '/?cc_connected=1')
})