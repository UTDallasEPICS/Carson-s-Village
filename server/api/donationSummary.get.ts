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

  if (session.user.role !== 'admin' && session.user.role !== 'advocate') {
    throw createError({
      statusCode: 401,
      statusMessage: 'Unauthorized',
    })
  }

  const [families, grouped] = await Promise.all([
    prisma.family.findMany({
      select: {
        id: true,
        family_name: true,
        Pages: {
          select: {
            id: true,
            page_first_name: true,
            page_last_name: true,
            donation_goal: true,
          },
        },
      },
    }),
    prisma.pageDonation.groupBy({
      by: ['pageCuid'],
      _count: { _all: true },
      _sum: { amount: true },
    }),
  ])

  return buildDonationSummary(
    families.map((family) => ({
      id: family.id,
      family_name: family.family_name,
      pages: family.Pages.map((page) => ({
        id: page.id,
        page_first_name: page.page_first_name,
        page_last_name: page.page_last_name,
        donation_goal: page.donation_goal ?? 0,
      })),
    })),
    grouped.map((row) => ({
      pageCuid: row.pageCuid,
      count: row._count._all,
      amountCents: row._sum.amount ?? 0,
    })),
  )
})
