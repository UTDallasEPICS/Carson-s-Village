export type DonationSummaryPage = {
  id: string
  page_first_name: string
  page_last_name: string
  donation_goal: number
}

export type DonationSummaryFamily = {
  id: string
  family_name: string
  pages: DonationSummaryPage[]
}

export type DonationAggregate = {
  pageCuid: string
  count: number
  amountCents: number
}

export type DonationSummary = {
  totals: {
    familyCount: number
    pageCount: number
    donationCount: number
    donatedCents: number
    goalCents: number
  }
  families: Array<{
    familyId: string
    familyName: string
    donationCount: number
    donatedCents: number
    goalCents: number
  }>
  pages: Array<{
    familyId: string
    familyName: string
    pageId: string
    pageName: string
    donationCount: number
    donatedCents: number
    goalCents: number
  }>
}

function compareName(left: string, right: string): number {
  return left.localeCompare(right, undefined, { sensitivity: 'base' })
}

function pageName(page: DonationSummaryPage): string {
  return `${page.page_first_name} ${page.page_last_name}`.trim()
}

function goalCents(goal: number | null | undefined): number {
  return typeof goal === 'number' && Number.isFinite(goal) ? goal : 0
}

export function buildDonationSummary(
  families: readonly DonationSummaryFamily[],
  aggregates: readonly DonationAggregate[],
): DonationSummary {
  const knownPages = new Set<string>()
  for (const family of families) {
    for (const page of family.pages) knownPages.add(page.id)
  }

  const byPage = new Map<string, { count: number, amountCents: number }>()
  for (const aggregate of aggregates) {
    if (!knownPages.has(aggregate.pageCuid)) continue
    const current = byPage.get(aggregate.pageCuid) ?? { count: 0, amountCents: 0 }
    current.count += aggregate.count
    current.amountCents += aggregate.amountCents
    byPage.set(aggregate.pageCuid, current)
  }

  const familyRows = families.map((family) => {
    let donationCount = 0
    let donatedCents = 0
    let familyGoal = 0
    for (const page of family.pages) {
      const aggregate = byPage.get(page.id)
      donationCount += aggregate?.count ?? 0
      donatedCents += aggregate?.amountCents ?? 0
      familyGoal += goalCents(page.donation_goal)
    }
    return {
      familyId: family.id,
      familyName: family.family_name,
      donationCount,
      donatedCents,
      goalCents: familyGoal,
    }
  })
  familyRows.sort((left, right) => compareName(left.familyName, right.familyName))

  const pageRows = families.flatMap((family) => family.pages.map((page) => {
    const aggregate = byPage.get(page.id)
    return {
      familyId: family.id,
      familyName: family.family_name,
      pageId: page.id,
      pageName: pageName(page),
      donationCount: aggregate?.count ?? 0,
      donatedCents: aggregate?.amountCents ?? 0,
      goalCents: goalCents(page.donation_goal),
    }
  }))
  pageRows.sort((left, right) => {
    const byFamily = compareName(left.familyName, right.familyName)
    if (byFamily !== 0) return byFamily
    return compareName(left.pageName, right.pageName)
  })

  let donationCount = 0
  let donatedCents = 0
  let totalGoal = 0
  for (const family of familyRows) {
    donationCount += family.donationCount
    donatedCents += family.donatedCents
    totalGoal += family.goalCents
  }

  return {
    totals: {
      familyCount: families.length,
      pageCount: pageRows.length,
      donationCount,
      donatedCents,
      goalCents: totalGoal,
    },
    families: familyRows,
    pages: pageRows,
  }
}
