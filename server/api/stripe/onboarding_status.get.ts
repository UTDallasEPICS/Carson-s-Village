import { familyNeedsStripeConnectOnboarding } from '../../utils/stripeConnectOnboarding'

export default defineEventHandler(async event => {
  const session = await auth.api.getSession({
    headers: event.headers,
  })
  if (!session?.user) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Unauthorized',
    })
  }

  if (session.user.role !== 'family' || !session.user.familyId) {
    return { needsOnboarding: false }
  }

  const family = await prisma.family.findUnique({
    where: { id: session.user.familyId },
    select: {
      acceptingDonations: true,
      stripeConnectOnboardingStatus: true,
    },
  })

  if (!family) {
    return { needsOnboarding: false }
  }

  const needsOnboarding = familyNeedsStripeConnectOnboarding(family)
  return { needsOnboarding }
})