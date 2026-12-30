import { prisma } from '#server/utils/prisma'

export const CONSTANT_CONTACT_PROVIDER = 'constant_contact' as const
export const ACCESS_TOKEN_REFRESH_BUFFER_MS = 5 * 60 * 1000

const TOKEN_URL = 'https://authz.constantcontact.com/oauth2/default/v1/token'
const SIGN_UP_URL = 'https://api.cc.email/v3/contacts/sign_up_form'

export class ConstantContactNotConnectedError extends Error {
  constructor() {
    super('Constant Contact is not connected')
    this.name = 'ConstantContactNotConnectedError'
  }
}

export function isAccessTokenFresh(expiresAt: Date, nowMs = Date.now()): boolean {
  return expiresAt.getTime() - nowMs > ACCESS_TOKEN_REFRESH_BUFFER_MS
}

type TokenResponse = {
  access_token: string
  refresh_token: string
  expires_in: number
}

type RuntimeCcConfig = {
  ccClientId: string
  ccClientSecret: string
  ccListId: string
}

export type CcRedirectUriConfig = {
  ccRedirectUri?: string | null
  BETTER_AUTH_URL?: string | null
}

/** OAuth redirect_uri; must match a Login redirect URI on the Constant Contact Okta app. */
export function resolveCcRedirectUri(config: CcRedirectUriConfig): string {
  const explicit = String(config.ccRedirectUri ?? '').trim()
  if (explicit) {
    return explicit
  }
  const origin = String(config.BETTER_AUTH_URL ?? process.env.BETTER_AUTH_URL ?? '')
    .trim()
    .replace(/\/+$/, '')
  if (!origin) {
    return ''
  }
  return `${origin}/api/cc/callback`
}

function basicAuthHeader(clientId: string, clientSecret: string): string {
  return `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`
}

async function parseTokenResponse(response: Response): Promise<TokenResponse> {
  const body = await response.text()
  if (!response.ok) {
    console.error('[constantContact] token exchange failed', response.status, body)
    throw new Error(`Constant Contact token request failed (${response.status})`)
  }
  return JSON.parse(body) as TokenResponse
}

export type ConstantContactServiceOptions = {
  fetchImpl?: typeof fetch
  getConfig?: () => RuntimeCcConfig
}

export class ConstantContactService {
  private refreshPromise: Promise<string> | null = null

  constructor(private readonly options: ConstantContactServiceOptions = {}) {}

  private get fetchImpl(): typeof fetch {
    return this.options.fetchImpl ?? fetch
  }

  private getConfig(): RuntimeCcConfig {
    if (this.options.getConfig) {
      return this.options.getConfig()
    }
    const runtime = useRuntimeConfig()
    return {
      ccClientId: String(runtime.ccClientId ?? ''),
      ccClientSecret: String(runtime.ccClientSecret ?? ''),
      ccListId: String(runtime.ccListId ?? ''),
    }
  }

  private async loadTokenRow() {
    return prisma.oAuthProviderToken.findUnique({
      where: { provider: CONSTANT_CONTACT_PROVIDER },
    })
  }

  private async persistTokens(tokens: TokenResponse): Promise<void> {
    const expiresAt = new Date(Date.now() + tokens.expires_in * 1000)
    await prisma.oAuthProviderToken.upsert({
      where: { provider: CONSTANT_CONTACT_PROVIDER },
      create: {
        provider: CONSTANT_CONTACT_PROVIDER,
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiresAt,
      },
      update: {
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiresAt,
      },
    })
  }

  private async refreshAccessToken(refreshToken: string): Promise<string> {
    const { ccClientId, ccClientSecret } = this.getConfig()
    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    })

    const response = await this.fetchImpl(TOKEN_URL, {
      method: 'POST',
      headers: {
        Authorization: basicAuthHeader(ccClientId, ccClientSecret),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    })

    const tokens = await parseTokenResponse(response)
    await this.persistTokens(tokens)
    return tokens.access_token
  }

  async getValidAccessToken(options?: { forceRefresh?: boolean }): Promise<string> {
    const row = await this.loadTokenRow()
    if (!row) {
      throw new ConstantContactNotConnectedError()
    }

    if (!options?.forceRefresh && isAccessTokenFresh(row.expiresAt)) {
      return row.accessToken
    }

    if (this.refreshPromise) {
      return this.refreshPromise
    }

    this.refreshPromise = this.refreshAccessToken(row.refreshToken)
      .finally(() => {
        this.refreshPromise = null
      })

    return this.refreshPromise
  }

  async exchangeAuthorizationCode(code: string, redirectUri: string): Promise<void> {
    const { ccClientId, ccClientSecret } = this.getConfig()
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
    })

    const response = await this.fetchImpl(TOKEN_URL, {
      method: 'POST',
      headers: {
        Authorization: basicAuthHeader(ccClientId, ccClientSecret),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    })

    const tokens = await parseTokenResponse(response)
    await this.persistTokens(tokens)
  }

  async subscribeContact(input: {
    email: string
    firstName?: string
    lastName?: string
  }): Promise<void> {
    const { ccListId } = this.getConfig()
    const payload: Record<string, unknown> = {
      email_address: input.email,
      list_memberships: [ccListId],
    }
    if (input.firstName) {
      payload.first_name = input.firstName
    }
    if (input.lastName) {
      payload.last_name = input.lastName
    }

    const attempt = async (accessToken: string) => {
      return this.fetchImpl(SIGN_UP_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })
    }

    let accessToken = await this.getValidAccessToken()
    let response = await attempt(accessToken)

    if (response.status === 401) {
      accessToken = await this.getValidAccessToken({ forceRefresh: true })
      response = await attempt(accessToken)
    }

    if (!response.ok) {
      const body = await response.text()
      console.error('[constantContact] sign_up_form failed', response.status, body)
      throw new Error(`Constant Contact subscribe failed (${response.status})`)
    }
  }
}

let defaultService: ConstantContactService | null = null

function getDefaultService(): ConstantContactService {
  if (!defaultService) {
    defaultService = new ConstantContactService()
  }
  return defaultService
}

export function getValidAccessToken(options?: { forceRefresh?: boolean }): Promise<string> {
  return getDefaultService().getValidAccessToken(options)
}

export function subscribeContact(input: {
  email: string
  firstName?: string
  lastName?: string
}): Promise<void> {
  return getDefaultService().subscribeContact(input)
}

export function exchangeAuthorizationCode(code: string, redirectUri: string): Promise<void> {
  return getDefaultService().exchangeAuthorizationCode(code, redirectUri)
}