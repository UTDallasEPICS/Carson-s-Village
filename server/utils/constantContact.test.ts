import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ACCESS_TOKEN_REFRESH_BUFFER_MS,
  ConstantContactService,
  isAccessTokenFresh,
  resolveCcRedirectUri,
} from '#server/utils/constantContact'

const provider = 'constant_contact'

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    oAuthProviderToken: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
  },
}))

vi.mock('#server/utils/prisma', () => ({
  prisma: prismaMock,
}))

function makeRow(overrides: Partial<{
  accessToken: string
  refreshToken: string
  expiresAt: Date
}> = {}) {
  return {
    provider,
    accessToken: overrides.accessToken ?? 'access-old',
    refreshToken: overrides.refreshToken ?? 'refresh-old',
    expiresAt: overrides.expiresAt ?? new Date(Date.now() + 60 * 60 * 1000),
    updatedAt: new Date(),
  }
}

describe('resolveCcRedirectUri', () => {
  it('uses explicit ccRedirectUri when set', () => {
    expect(
      resolveCcRedirectUri({
        ccRedirectUri: 'https://custom.example/api/cc/callback',
        BETTER_AUTH_URL: 'https://ignored.example',
      }),
    ).toBe('https://custom.example/api/cc/callback')
  })

  it('derives from BETTER_AUTH_URL without trailing slash', () => {
    expect(
      resolveCcRedirectUri({
        ccRedirectUri: '',
        BETTER_AUTH_URL: 'https://pages-staged.carsonsvillage.org/',
      }),
    ).toBe('https://pages-staged.carsonsvillage.org/api/cc/callback')
  })

  it('returns empty when neither explicit nor base URL is configured', () => {
    expect(resolveCcRedirectUri({ ccRedirectUri: '', BETTER_AUTH_URL: '' })).toBe('')
  })
})

describe('isAccessTokenFresh', () => {
  it('returns true when expiry is more than 5 minutes away', () => {
    const now = Date.now()
    const expiresAt = new Date(now + ACCESS_TOKEN_REFRESH_BUFFER_MS + 60_000)
    expect(isAccessTokenFresh(expiresAt, now)).toBe(true)
  })

  it('returns false when expiry is within the 5-minute buffer', () => {
    const now = Date.now()
    const expiresAt = new Date(now + ACCESS_TOKEN_REFRESH_BUFFER_MS - 1_000)
    expect(isAccessTokenFresh(expiresAt, now)).toBe(false)
  })
})

describe('ConstantContactService.getValidAccessToken', () => {
  const config = {
    ccClientId: 'client-id',
    ccClientSecret: 'client-secret',
    ccListId: 'list-id',
  }

  beforeEach(() => {
    prismaMock.oAuthProviderToken.findUnique.mockReset()
    prismaMock.oAuthProviderToken.upsert.mockReset()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('does not refresh when access token is still fresh', async () => {
    const fetchImpl = vi.fn()
    const service = new ConstantContactService({
      fetchImpl,
      getConfig: () => config,
    })

    prismaMock.oAuthProviderToken.findUnique.mockResolvedValue(
      makeRow({ accessToken: 'still-valid', expiresAt: new Date(Date.now() + 30 * 60 * 1000) }),
    )

    const token = await service.getValidAccessToken()
    expect(token).toBe('still-valid')
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('refreshes when access token is inside the expiry buffer', async () => {
    let refreshCalls = 0
    const fetchImpl = vi.fn(async () => {
      refreshCalls += 1
      return new Response(
        JSON.stringify({
          access_token: 'access-new',
          refresh_token: 'refresh-new',
          expires_in: 3600,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    })

    const service = new ConstantContactService({
      fetchImpl,
      getConfig: () => config,
    })

    prismaMock.oAuthProviderToken.findUnique.mockResolvedValue(
      makeRow({ expiresAt: new Date(Date.now() + 60_000) }),
    )
    prismaMock.oAuthProviderToken.upsert.mockResolvedValue({})

    const token = await service.getValidAccessToken()
    expect(token).toBe('access-new')
    expect(refreshCalls).toBe(1)
    expect(prismaMock.oAuthProviderToken.upsert).toHaveBeenCalledTimes(1)
  })

  it('shares a single refresh across concurrent calls', async () => {
    let refreshCalls = 0
    const fetchImpl = vi.fn(async () => {
      refreshCalls += 1
      await new Promise(resolve => setTimeout(resolve, 20))
      return new Response(
        JSON.stringify({
          access_token: 'access-shared',
          refresh_token: 'refresh-shared',
          expires_in: 3600,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    })

    const service = new ConstantContactService({
      fetchImpl,
      getConfig: () => config,
    })

    prismaMock.oAuthProviderToken.findUnique.mockResolvedValue(
      makeRow({ expiresAt: new Date(Date.now() + 60_000) }),
    )
    prismaMock.oAuthProviderToken.upsert.mockResolvedValue({})

    const [a, b, c] = await Promise.all([
      service.getValidAccessToken(),
      service.getValidAccessToken(),
      service.getValidAccessToken(),
    ])

    expect(a).toBe('access-shared')
    expect(b).toBe('access-shared')
    expect(c).toBe('access-shared')
    expect(refreshCalls).toBe(1)
    expect(prismaMock.oAuthProviderToken.upsert).toHaveBeenCalledTimes(1)
  })
})