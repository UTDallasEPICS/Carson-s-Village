import Stripe from "stripe"
import { isEmail } from 'class-validator';
import { TEXT_LIMITS } from '#shared/utils/textLimits'
import { assertTextLimits } from '~~/server/utils/textLimits'
import { subscribeContact } from '#server/utils/constantContact'

const runtime = useRuntimeConfig()

/*
*	/Page/cuid
*	function:	POST
*	submit donation details to the database and creates a stripe session
*/
export default defineEventHandler(async event => {
  const body = await readBody(event)
  assertTextLimits(body, TEXT_LIMITS.donation)

  // Not awaited, so a failed or slow Constant Contact request cannot block checkout.
  const newsletterEmail = typeof body?.donorEmail === 'string' ? body.donorEmail.trim().toLowerCase() : ''
  if (body?.subscribeToNewsletter === true && newsletterEmail && isEmail(newsletterEmail)) {
    const firstName = typeof body.donorFirstName === 'string' ? body.donorFirstName.trim() : ''
    const lastName = typeof body.donorLastName === 'string' ? body.donorLastName.trim() : ''
    subscribeContact({
      email: newsletterEmail,
      firstName: firstName || undefined,
      lastName: lastName || undefined,
    }).catch((e) => {
      console.error('[stripe/create_session] newsletter subscription failed', e)
    })
  }

  // Anonymity only affects the names recorded with the donation
  const isAnonymous = body?.isAnonymous === true
  const donorFirstName = isAnonymous ? 'anonymous' : body.donorFirstName
  const donorLastName = isAnonymous ? '' : body.donorLastName

  const stripe = new Stripe(runtime.STRIPE_SECRET)

  try {
    const betterAuthUrl = redirectOrigin(event)

    const page = await prisma.page.findFirst({
      where: {
        id: body.pageCuid
      },
      include: {
        Family: {
          select: { stripe_account_id: true }
        }
      }
    })
      
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      // Only use email if it's provided and valid
      customer_email: isEmail(body.donorEmail) ? body.donorEmail : undefined,
      line_items: [
        {
          price_data: {
            currency: 'usd',
            unit_amount: body.amount,
            product_data: {
              name: `Donation to ${page?.page_first_name} ${page?.page_last_name}`,
            },
          },
          quantity: 1
        },
      ],
      metadata: {
        target_family_id: body.familyCuid,
        target_pageCuid: body.pageCuid,
        target_first_name: page?.page_first_name,
        target_last_name: page?.page_last_name,
        donor_first_name: donorFirstName,
        donor_last_name: donorLastName,
        donation_date: Date.now(),
        comments: body.comments,
      },

      // attach metadata to payment as well, and also add donor email
      payment_intent_data: {
        metadata: {
          target_family_id: body.familyCuid,
          target_pageCuid: body.pageCuid,
          target_first_name: page?.page_first_name,
          target_last_name: page?.page_last_name,
          donor_first_name: donorFirstName,
          donor_last_name: donorLastName,
          donor_email: isEmail(body.donorEmail) ? body.donorEmail : undefined,
          donation_date: Date.now(),
          comments: body.comments,
        },
      },
      success_url: `${betterAuthUrl}/Page/${body.pageCuid}?donation=success`,
      cancel_url: `${betterAuthUrl}/Page/${body.pageCuid}`,
    },
    {
      stripeAccount: `${page?.Family.stripe_account_id}`
    });

    return session.url;
  } 
  catch(e) {
    console.error(e);
    throw createError({ 
      statusCode: 500,
      statusMessage: "Error occurred creating stripe checkout session"
    });
  }
 
});
