/*	/EditFamily/cuid
*	  function:	PUT
*	  submit updated family details to database
*/
import { Prisma } from "~~/prisma/generated/client";
import { assertCanAddFamilyMember } from "~~/server/utils/familyMemberLimit";
import { stripeConnectOnboardingStatusForAcceptingDonations } from "~~/server/utils/stripeConnectOnboarding";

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
  const { family_name, familyCuid, advocateCuid, acceptingDonations } = body

  if(user.role === "advocate" || user.role === "admin") {
    const existingFamily = await prisma.family.findUnique({
      where: { id: familyCuid as string },
      select: {
        advocateCuid: true,
        stripeConnectOnboardingStatus: true,
      },
    })

    if (advocateCuid) {
      const advocate = await prisma.user.findUnique({
        where: { id: advocateCuid as string },
        select: { id: true, isActive: true, role: true },
      })
      if (!advocate || (advocate.role !== 'advocate' && advocate.role !== 'admin')) {
        throw createError({
          statusCode: 400,
          message: 'Selected advocate not found',
        })
      }
      // Allow keeping a deactivated advocate already on record; block new inactive assignments.
      if (!advocate.isActive && existingFamily?.advocateCuid !== advocateCuid) {
        throw createError({
          statusCode: 400,
          message: 'Cannot assign a deactivated advocate',
        })
      }
    }

    try {
      if (body.name && body.email) {
        await assertCanAddFamilyMember(familyCuid as string)
      }

      const result = await prisma.$transaction(async (prisma) => {
        if (body.name && body.email) {
          await prisma.user.create({
            data: {
              name: body.name,
              email: body.email,
              phone: body.phone,
              address: body.address,
              role: 'family',
              familyId: familyCuid
            }
          })
        }

        const updatedFamily = await prisma.family.update({
          where: {
            id: familyCuid as string
          },
          data: {
            family_name: family_name,
            advocateCuid: advocateCuid,
            acceptingDonations: acceptingDonations,
            ...(typeof acceptingDonations === 'boolean' && existingFamily
              ? {
                stripeConnectOnboardingStatus: stripeConnectOnboardingStatusForAcceptingDonations(
                  acceptingDonations,
                  existingFamily.stripeConnectOnboardingStatus,
                ),
              }
              : {}),
          }
        });
        
        return updatedFamily;
      })

      return result;
    } catch (e: any) {
      if (e?.statusCode) {
        throw e
      }
      console.error(`Failed to update family ${familyCuid}:`, e)

      if (e instanceof Prisma.PrismaClientKnownRequestError) {

        // User already exists
        if (e.code === "P2002") {
          throw createError({
            statusCode: 400,
            message: 'User already exists'
          })
        }
        
        // Failed to find advocate or family id
        else if (e.code === "P2025" || e.code === "P2003") {
          throw createError({
            statusCode: 400,
            message: `Failed to find ${e.meta?.target || 'Family or Advocate'}`
          })
        }
      }

      throw createError({
        statusCode: 500,
        statusMessage: e?.message
          ? `Failed to update family ${familyCuid}: ${e.message}`
          : `Failed to update family ${familyCuid}`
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
