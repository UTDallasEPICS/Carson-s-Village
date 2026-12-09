import type { StripeConnectOnboardingStatus } from '~~/prisma/generated/client'
import type Stripe from 'stripe'

export type FamilyStripeOnboardingFields = {
  acceptingDonations: boolean
  stripeConnectOnboardingStatus: StripeConnectOnboardingStatus
}

export function familyNeedsStripeConnectOnboarding(
  family: FamilyStripeOnboardingFields,
): boolean {
  if (!family.acceptingDonations) {
    return false
  }
  return family.stripeConnectOnboardingStatus === 'pending'
}

export function stripeConnectOnboardingStatusForAcceptingDonations(
  acceptingDonations: boolean,
  current: StripeConnectOnboardingStatus,
): StripeConnectOnboardingStatus {
  if (!acceptingDonations) {
    return 'not_required'
  }
  if (current === 'not_required') {
    return 'pending'
  }
  return current
}

export async function createStripeConnectOnboardingLink(
  stripe: Stripe,
  stripeAccountId: string,
  betterAuthUrl: string,
): Promise<string> {
  const accountLink = await stripe.accountLinks.create({
    account: stripeAccountId,
    refresh_url: `${betterAuthUrl}/`,
    return_url: `${betterAuthUrl}/api/complete_onboarding?stripe_account_id=${stripeAccountId}`,
    type: 'account_onboarding',
  })
  return accountLink.url
}