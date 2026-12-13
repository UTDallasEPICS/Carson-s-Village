import 'dotenv/config'
import fs from 'fs'
import path from 'path'
import type { Role, StripeConnectOnboardingStatus } from './generated/client'
import { PrismaClient } from './generated/client'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'
import { TEXT_LIMITS } from '../shared/utils/textLimits'

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL,
})

const prisma = new PrismaClient({ adapter })

const seedDir = path.join(import.meta.dirname ?? __dirname, 'seed')

const STAGE_TEST_PAGE_ID = 'a0000000-0000-4000-8000-000000000010'
const STAGE_TEST_FAMILY_ID = 'family-001'
const STAGE_FAMILY_USER_EMAIL = 'beesoncaleb@gmail.com'
const STAGE_SEED_IMAGE_IDS = [
  'a0000000-0000-4000-8000-000000000011',
  'a0000000-0000-4000-8000-000000000012',
] as const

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

function testTextAtLimit(length: number, label: string): string {
  const prefix = `[stage-seed ${label}] `
  if (length <= prefix.length) {
    return prefix.slice(0, length)
  }
  return (prefix + 'x'.repeat(length)).slice(0, length)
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

async function seedStageTestPage(userIdByEmail: Map<string, string>) {
  console.log('Seeding stage test memorial page...')

  const userId = requireSeededUserId(
    userIdByEmail,
    STAGE_FAMILY_USER_EMAIL,
    STAGE_TEST_FAMILY_ID,
    'page owner',
  )

  const imageSpecs = [
    { id: STAGE_SEED_IMAGE_IDS[0], url: '/media2.png' },
    { id: STAGE_SEED_IMAGE_IDS[1], url: '/media3.png' },
  ] as const

  for (const spec of imageSpecs) {
    await prisma.image.upsert({
      where: { id: spec.id },
      update: { url: spec.url },
      create: {
        id: spec.id,
        url: spec.url,
      },
    })
  }

  const startDate = new Date('2026-01-15T12:00:00.000Z')

  const stagePageData = {
    page_first_name: 'Stage',
    page_last_name: 'Memorial Test',
    day_of_birth: new Date('1940-03-10T00:00:00.000Z'),
    day_of_passing: new Date('2026-01-01T00:00:00.000Z'),
    visitation_date: new Date('2026-01-20T14:00:00.000Z'),
    visitation_location: 'Riverview Community Chapel',
    visitation_address: '1200 Harbor Lane, Springfield, ST 62704',
    visitation_description: testTextAtLimit(
      TEXT_LIMITS.page.visitation_description,
      'visitation_description',
    ),
    funeral_date: new Date('2026-01-21T11:00:00.000Z'),
    funeral_location: 'Springfield Memorial Gardens',
    funeral_address: '88 Willow Path, Springfield, ST 62704',
    funeral_description: testTextAtLimit(
      TEXT_LIMITS.page.funeral_description,
      'funeral_description',
    ),
    obituary: testTextAtLimit(TEXT_LIMITS.page.obituary, 'obituary'),
    donation_goal: 0,
    donation_description: testTextAtLimit(
      TEXT_LIMITS.page.donation_description,
      'donation_description',
    ),
    amount_raised: 0,
    userCuid: userId,
    profileImageCuid: STAGE_SEED_IMAGE_IDS[0],
    familyCuid: STAGE_TEST_FAMILY_ID,
    status: 'active',
    donation_status: 'in progress',
    duration: '0 days',
    start_date: startDate,
    goal_met_date: null,
    last_donation_date: null,
  }

  const pageRecord = await prisma.page.upsert({
    where: { id: STAGE_TEST_PAGE_ID },
    update: stagePageData,
    create: {
      id: STAGE_TEST_PAGE_ID,
      ...stagePageData,
    },
  })

  await prisma.image.updateMany({
    where: { id: { in: [...STAGE_SEED_IMAGE_IDS] } },
    data: { pageCuid: STAGE_TEST_PAGE_ID },
  })

  await prisma.reply.deleteMany({ where: { pageCuid: STAGE_TEST_PAGE_ID } })

  const commentSpecs = [
    { name: 'Neighbor One', label: 'comment-1' },
    { name: 'Coworker Two', label: 'comment-2' },
    { name: 'Family Friend Three', label: 'comment-3' },
  ] as const

  for (const [index, spec] of commentSpecs.entries()) {
    await prisma.reply.create({
      data: {
        pageCuid: STAGE_TEST_PAGE_ID,
        familyCuid: STAGE_TEST_FAMILY_ID,
        name: spec.name,
        reply: testTextAtLimit(TEXT_LIMITS.reply.reply, spec.label),
        date: new Date(`2026-01-${16 + index}T10:00:00.000Z`),
        suspended: false,
      },
    })
  }

  console.log(pageRecord)
  console.log(
    `Stage test page id: ${STAGE_TEST_PAGE_ID} (${imageSpecs.length} images, ${commentSpecs.length} comments)`,
  )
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

  if (mode === 'stage') {
    await seedStageTestPage(userIdByEmail)
  }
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
