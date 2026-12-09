/*	/EditUser/0
*	  function:	POST
*	  submit family and first user account details to database
*/

import { Prisma } from "~~/prisma/generated/client";
import { sendInvite } from "#server/utils/emails/sendInvite.ts";
const runtime = useRuntimeConfig()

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

  const body = await readBody(event);

  const {
    family_name,
    name,
    email,
    phone, 
    address,
    acceptingDonations
  } = body

  if(user.role === "advocate" || user.role === "admin") {
    try {
      const donationsEnabled = acceptingDonations ?? true
      const queryRes = await prisma.family.create({
        data: {
          family_name: family_name,
          acceptingDonations: donationsEnabled,
          stripeConnectOnboardingStatus: donationsEnabled ? 'pending' : 'not_required',
          AdvocateResponsible: {
            connect: {
              id: user.id
            }
          },
          FamilyMembers: {
            create: {
              name,
              email,
              phone,
              address,
            }
          }
        }
      })

      await sendInvite(body.email, body.name);
      return queryRes
    } catch (e) {
      console.error("An error occured while trying to create family:\n", e)

      if (e instanceof Prisma.PrismaClientKnownRequestError) {
        if (e.code === "P2002") {
          throw createError({
            statusCode: 400,
            message: 'User already exists'
          })
        }
      }

      throw createError({
        statusCode: 500,
        statusMessage: 'Something went wrong',
        cause: e
      });
    }
  }
  else {
    throw createError({
      statusCode: 401,
      statusMessage: 'Unauthorized'
    });
  }
})
