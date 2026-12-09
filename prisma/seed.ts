import 'dotenv/config'
import fs from 'fs'
import path from 'path'
import type { Role, StripeConnectOnboardingStatus } from './generated/client'
import { PrismaClient } from './generated/client'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL,
})

const prisma = new PrismaClient({ adapter })

const seedDir = path.join(import.meta.dirname ?? __dirname, 'seed')

type SeedEnvironment = 'stage' | 'prod'

type RawUser = {
  name: string
  email: string
  role?: Role
}

type RawFamily = {
  id: string
  name: string
  family_users: string[]
  advocate: string
  acceptingDonations: boolean
  stripe_account_id: string | null
  stripeConnectOnboardingStatus?: StripeConnectOnboardingStatus
}

function resolveSeedStripeConnectOnboardingStatus(
  family: Pick<
    RawFamily,
    'acceptingDonations' | 'stripe_account_id' | 'stripeConnectOnboardingStatus'
  >,
): StripeConnectOnboardingStatus {
  if (family.stripeConnectOnboardingStatus) {
    return family.stripeConnectOnboardingStatus
  }
  if (!family.acceptingDonations) {
    return 'not_required'
  }
  return family.stripe_account_id ? 'complete' : 'pending'
}

function readSeedJson<T>(filename: string): T {
  return JSON.parse(
    fs.readFileSync(path.join(seedDir, filename), 'utf-8'),
  ) as T
}

function resolveSeedEnvironment(): SeedEnvironment | 'full' {
  const env = process.env.SEED_ENV?.toLowerCase()
  if (env === 'prod') {
    return 'prod'
  }
  if (env === 'stage') {
    return 'stage'
  }
  return 'full'
}

async function seedUsers(users: RawUser[]) {
  console.log(`Seeding ${users.length} user(s)...`)
  const userIdByEmail = new Map<string, string>()

  for (const user of users) {
    const userResult = await prisma.user.upsert({
      where: {
        email: user.email,
      },
      update: {
        name: user.name,
        role: user.role ?? 'family',
      },
      create: {
        email: user.email,
        name: user.name,
        role: user.role ?? 'family',
      },
    })
    userIdByEmail.set(userResult.email, userResult.id)
    console.log(userResult)
  }

  return userIdByEmail
}

function requireSeededUserId(
  userIdByEmail: Map<string, string>,
  email: string,
  familyId: string,
  field: string,
): string {
  const id = userIdByEmail.get(email)
  if (!id) {
    throw new Error(
      `Family "${familyId}": ${field} "${email}" not in this seed run`,
    )
  }
  return id
}

async function seedFamilies(
  families: RawFamily[],
  userIdByEmail: Map<string, string>,
) {
  console.log(`Seeding ${families.length} family/families...`)

  for (const family of families) {
    const advocateId = requireSeededUserId(
      userIdByEmail,
      family.advocate,
      family.id,
      'advocate',
    )

    const memberIds = family.family_users.map((email) =>
      requireSeededUserId(userIdByEmail, email, family.id, 'family user'),
    )

    const stripeConnectOnboardingStatus =
      resolveSeedStripeConnectOnboardingStatus(family)

    const familyRecord = await prisma.family.upsert({
      where: { id: family.id },
      update: {
        family_name: family.name,
        advocateCuid: advocateId,
        acceptingDonations: family.acceptingDonations,
        stripe_account_id: family.stripe_account_id,
        stripeConnectOnboardingStatus,
      },
      create: {
        id: family.id,
        family_name: family.name,
        advocateCuid: advocateId,
        acceptingDonations: family.acceptingDonations,
        stripe_account_id: family.stripe_account_id,
        stripeConnectOnboardingStatus,
      },
    })

    for (const memberId of memberIds) {
      await prisma.user.update({
        where: { id: memberId },
        data: { familyId: familyRecord.id },
      })
    }

    console.log(familyRecord)
  }
}

async function main() {
  const mode = resolveSeedEnvironment()
  console.log(`Seed mode: ${mode === 'full' ? 'full (ENV unset or not stage/prod)' : mode}`)

  const allUsers = readSeedJson<RawUser[]>('users.json')
  const usersToSeed =
    mode === 'prod'
      ? allUsers.filter((user) => user.role === 'admin')
      : allUsers

  if (mode === 'prod' && usersToSeed.length === 0) {
    throw new Error('Prod seed requires at least one admin user in prisma/seed/users.json')
  }

  const userIdByEmail = await seedUsers(usersToSeed)

  if (mode === 'prod') {
    console.log('Skipping families (ENV=prod).')
    return
  }

  const families = readSeedJson<RawFamily[]>('families.json')
  await seedFamilies(families, userIdByEmail)
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (e) => {
    console.error(e)
    await prisma.$disconnect()
    process.exit(1)
  })
