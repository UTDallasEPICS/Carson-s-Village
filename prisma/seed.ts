import 'dotenv/config'
import fs from 'fs'
import path from 'path'
import type { Role } from './generated/client'
import { PrismaClient } from './generated/client'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL,
})

const prisma = new PrismaClient({ adapter })

const seedDir = path.join(import.meta.dirname ?? __dirname, 'seed')

type SeedEnvironment = 'stage' | 'prod'

type RawUser = {
  id: string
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
  const seededIds = new Set<string>()

  for (const user of users) {
    const userResult = await prisma.user.upsert({
      where: {
        id: user.id,
      },
      update: {
        name: user.name,
        email: user.email,
        role: user.role ?? 'family',
      },
      create: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role ?? 'family',
      },
    })
    seededIds.add(userResult.id)
    console.log(userResult)
  }

  return seededIds
}

async function seedFamilies(
  families: RawFamily[],
  seededUserIds: Set<string>,
) {
  console.log(`Seeding ${families.length} family/families...`)

  for (const family of families) {
    if (!seededUserIds.has(family.advocate)) {
      throw new Error(
        `Family "${family.id}": advocate "${family.advocate}" not in this seed run`,
      )
    }

    for (const memberId of family.family_users) {
      if (!seededUserIds.has(memberId)) {
        throw new Error(
          `Family "${family.id}": family user "${memberId}" not in this seed run`,
        )
      }
    }

    const familyRecord = await prisma.family.upsert({
      where: { id: family.id },
      update: {
        family_name: family.name,
        advocateCuid: family.advocate,
        acceptingDonations: family.acceptingDonations,
        stripe_account_id: family.stripe_account_id,
      },
      create: {
        id: family.id,
        family_name: family.name,
        advocateCuid: family.advocate,
        acceptingDonations: family.acceptingDonations,
        stripe_account_id: family.stripe_account_id,
      },
    })

    for (const memberId of family.family_users) {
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

  const seededUserIds = await seedUsers(usersToSeed)

  if (mode === 'prod') {
    console.log('Skipping families (ENV=prod).')
    return
  }

  const families = readSeedJson<RawFamily[]>('families.json')
  await seedFamilies(families, seededUserIds)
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
