
import Stripe from "stripe"
const runtime = useRuntimeConfig()

// This api endpoint happens after a family member onboards to Stripe Connect.
// After the family has submitted all of their details to Stripe, their Carson's Village pages will be active.

export default defineEventHandler(async event => {
  const session = await auth.api.getSession({
    headers: event.headers
  })
  if (!session || !session.user) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Unauthorized'
    });
  }
  const user = session.user

  const { stripe_account_id } = getQuery(event)
  const stripe = new Stripe(runtime.STRIPE_SECRET)
  const stripeAccountFull = await stripe.accounts.retrieve(stripe_account_id as string)
  
  if (stripeAccountFull.details_submitted) {
    await prisma.$transaction([
      prisma.family.update({
        where: { id: user.familyId as string },
        data: { stripeConnectOnboardingStatus: 'complete' },
      }),
      prisma.page.updateMany({
        where: {
          familyCuid: user.familyId as string,
        },
        data: {
          status: 'active',
        },
      }),
    ])
  }

  return await sendRedirect(event, '/')
  
})
