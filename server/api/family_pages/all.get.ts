/*
*	/api/family_pages/all
*	function:	GET
*	all family pages for a family's cuid (unpaginated)
*/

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

  const { family_cuid } = getQuery(event);

  if((family_cuid as string) == "0"  || family_cuid == undefined){
      return []
  }

  if(user.role === "advocate"  || user.role == "admin" || user.familyId == family_cuid as string) {
    return await prisma.page.findMany({
      where: {
        familyCuid : family_cuid as string
      },
      include: {
        User: true,
        Family: {
          include: {
            AdvocateResponsible: {
              select: {
                name: true
              }
            }
          }
        }
      }
    })
  } else {
    throw createError({
      statusCode: 401,
      statusMessage: 'Unauthorized'
    });
  }
})
