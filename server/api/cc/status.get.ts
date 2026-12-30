import { CONSTANT_CONTACT_PROVIDER } from '#server/utils/constantContact'

export default defineEventHandler(async (event) => {
  const session = await auth.api.getSession({
    headers: event.headers,
  })
  if (!session?.user) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Unauthorized',
    })
  }

  if (session.user.role !== 'admin') {
    return { needsAuth: false }
  }

  const row = await prisma.oAuthProviderToken.findUnique({
    where: { provider: CONSTANT_CONTACT_PROVIDER },
    select: { provider: true },
  })

  return { needsAuth: !row }
})
