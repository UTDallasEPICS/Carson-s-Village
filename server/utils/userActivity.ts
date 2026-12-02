export const INACTIVE_AFTER_DAYS = 180

export type UserActivityUser = {
  id: string
  name: string
  email: string
  role: 'admin' | 'advocate' | 'family'
  isActive: boolean
  lastActiveAt: Date | null
  families: Array<{
    family_name: string
    pages: Array<{
      id: string
      page_first_name: string
      page_last_name: string
      donation_goal: number
      amount_raised: number
    }>
  }>
}

export type UserActivityReport = {
  activeUserCount: number
  advocates: Array<{
    id: string
    name: string
    email: string
    isActive: boolean
    familyCount: number
    pageCount: number
    totalRaisedCents: number
    pages: Array<{
      id: string
      familyName: string
      pageName: string
      goalCents: number
      raisedCents: number
    }>
  }>
  inactiveCandidates: Array<{
    id: string
    name: string
    email: string
    role: 'admin' | 'advocate' | 'family'
    lastActiveAt: string | null
  }>
}

const nameCompare = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' })

export function buildUserActivity(users: readonly UserActivityUser[], now: Date): UserActivityReport {
  const cutoff = now.getTime() - INACTIVE_AFTER_DAYS * 24 * 60 * 60 * 1000

  const activeUserCount = users.filter(user => user.isActive === true).length

  const advocates = users
    .filter(user => user.role === 'advocate')
    .map((user) => {
      const pages = user.families.flatMap(family =>
        family.pages.map(page => ({
          id: page.id,
          familyName: family.family_name,
          pageName: `${page.page_first_name} ${page.page_last_name}`.trim(),
          goalCents: page.donation_goal,
          raisedCents: page.amount_raised,
        })),
      )
      return {
        id: user.id,
        name: user.name,
        email: user.email,
        isActive: user.isActive,
        familyCount: user.families.length,
        pageCount: pages.length,
        totalRaisedCents: pages.reduce((sum, page) => sum + page.raisedCents, 0),
        pages,
      }
    })
    .sort((a, b) => nameCompare(a.name, b.name))

  const inactiveCandidates = users
    .filter(user => user.isActive === true && (user.lastActiveAt === null || user.lastActiveAt.getTime() < cutoff))
    .sort((a, b) => {
      if (a.lastActiveAt === null && b.lastActiveAt !== null) return -1
      if (a.lastActiveAt !== null && b.lastActiveAt === null) return 1
      if (a.lastActiveAt && b.lastActiveAt) {
        const delta = a.lastActiveAt.getTime() - b.lastActiveAt.getTime()
        if (delta !== 0) return delta
      }
      return nameCompare(a.name, b.name)
    })
    .map(user => ({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      lastActiveAt: user.lastActiveAt ? user.lastActiveAt.toISOString() : null,
    }))

  return { activeUserCount, advocates, inactiveCandidates }
}
