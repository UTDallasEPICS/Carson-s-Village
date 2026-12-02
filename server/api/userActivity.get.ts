import { buildUserActivity, type UserActivityUser } from '../utils/userActivity'

export default defineEventHandler(async (event) => {
  const session = await auth.api.getSession({
    headers: event.headers,
  })
  if (!session || !session.user) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Unauthorized',
    })
  }
  if (session.user.role !== 'admin') {
    throw createError({
      statusCode: 401,
      statusMessage: 'Unauthorized',
    })
  }

  const rows = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      sessions: { select: { updatedAt: true } },
      AdvocateFamily: {
        select: {
          family_name: true,
          Pages: {
            select: {
              id: true,
              page_first_name: true,
              page_last_name: true,
              donation_goal: true,
              amount_raised: true,
            },
          },
        },
      },
    },
  })

  const users: UserActivityUser[] = rows.map((row) => {
    let lastActiveAt: Date | null = null
    for (const sessionRow of row.sessions) {
      if (!lastActiveAt || sessionRow.updatedAt > lastActiveAt) {
        lastActiveAt = sessionRow.updatedAt
      }
    }
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      isActive: row.isActive,
      lastActiveAt,
      families: row.AdvocateFamily.map(family => ({
        family_name: family.family_name,
        pages: family.Pages,
      })),
    }
  })

  return buildUserActivity(users, new Date())
})
