/*
*	/api/family_pages
*	function:	GET
*	paginated family pages for a family's cuid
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

  const { family_cuid, page_number} = getQuery(event);
  const rawPageNumber = Array.isArray(page_number) ? page_number[0] : page_number
  const pageIndex = Number(rawPageNumber)
  const skip = Number.isInteger(pageIndex) && pageIndex > 0 ? pageIndex * 12 : 0

  if((family_cuid as string) == "0"  || family_cuid == undefined){
      return {
        Pagination: { total: 0 },
        data: [],
      }
  }

  if(user.role === "advocate"  || user.role == "admin" || user.familyId == family_cuid as string) {
    const [count, pagesResult] = await prisma.$transaction([
      prisma.page.count({ 
        where: {
          familyCuid : family_cuid as string
        }
      }),
      prisma.page.findMany({
        where: {
          familyCuid : family_cuid as string
        },
        skip,
        take: 12,    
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
      }),
    ])

    return {
      Pagination: {
      total: count },
      data:  pagesResult,
    };
  } else {
    throw createError({
      statusCode: 401,
      statusMessage: 'Unauthorized'
    });
  }
})
