import type { PageDonation } from '../../types.d.ts'
import { dateFormat, donationGoalFormat } from './index'
import { downloadExcelSheet, downloadExcelWorkbook } from './excel'

function reportFilenameDate(date = new Date()): string {
  const formatted = dateFormat(date.toString(), true).replaceAll('/', '-')
  const [month = '', day = '', year = ''] = formatted.split('-')
  const formatedMonth = parseInt(month) >= 10 ? month : `0${month}`
  const formatedDay = parseInt(day) >= 10 ? day : `0${day}`
  return `${year}-${formatedMonth}-${formatedDay}`
}

function toExcelDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null
  const date = value instanceof Date ? value : new Date(value as string | number)
  return Number.isNaN(date.getTime()) ? null : date
}

type DonationReportRow = PageDonation & {
  Page?: {
    page_first_name?: string | null
    page_last_name?: string | null
  } | null
}

function donationPageName(donation: DonationReportRow): string {
  return `${donation.Page?.page_first_name ?? ''} ${donation.Page?.page_last_name ?? ''}`.trim()
}

/** Download the family donation report. Amounts are dollars. `allPages` adds a Page Name column. */
export async function downloadDonationReport(
  donations: readonly DonationReportRow[] | null | undefined,
  pageName: string,
  allPages = false,
): Promise<void> {
  const columns = [
    { header: 'ID', key: 'id' },
    { header: 'Donor Name', key: 'donorName', width: 15 },
    { header: 'Email', key: 'email', width: 20 },
    { header: 'Amount ($)', key: 'amount', width: 10 },
    { header: 'Date Processed', key: 'dateProcessed', width: 14 },
    { header: 'Comments', key: 'comments', width: 10 },
  ]
  if (allPages) {
    columns.splice(2, 0, { header: 'Page Name', key: 'pageName', width: 15 })
  }

  await downloadExcelSheet({
    filename: `donation_report_${pageName}_${reportFilenameDate()}`,
    sheetName: 'Donations',
    columns,
    rows: (donations ?? []).map((donation) => ({
      id: donation.id,
      donorName: `${donation.donorFirstName} ${donation.donorLastName}`.trim(),
      email: donation.donorEmail,
      amount: (donation.amount / 100),
      dateProcessed: toExcelDate(donation.donationProcessed),
      comments: donation.comments,
      ...(allPages ? { pageName: donationPageName(donation) } : {}),
    })),
    sumColumns: [
      "amount"
    ],
  })
}

export type FamilyReportPage = {
  donation_goal?: number | string | null
  amount_raised?: number | string | null
  deadline?: string | Date | null
  donation_status?: string | null
  start_date?: string | Date | null
  goal_met_date?: string | Date | null
  page_first_name?: string | null
  page_last_name?: string | null
  /** Advocate full name, copied from User.name. */
  name?: string | null
  familyName?: string | null
  donationCount?: number | null
  status?: string | null
  duration?: string | null
}

/** Goal Met cell: No Goal, the met date, Not Met, or In Progress. */
export function familyReportGoalMet(page: FamilyReportPage): string {
  const goalCents = Number(page.donation_goal) || 0
  if (goalCents <= 0) return 'No Goal'
  if (page.goal_met_date) return dateFormat(String(page.goal_met_date), true)
  const deadline = page.deadline ? new Date(page.deadline).getTime() : Number.NaN
  const failed = String(page.donation_status ?? '').toLowerCase() === 'failed'
  if (failed || (Number.isFinite(deadline) && deadline < Date.now())) return 'Not Met'
  return 'In Progress'
}

/** Download the advocate family report. Summary is one row per family. Detail is one row per page. */
export async function downloadFamilyReport(
  pages: readonly FamilyReportPage[] | null | undefined,
  familyName: string,
): Promise<void> {
  const detail = (pages ?? []).filter((page) => page != null)
  const byFamily = new Map<string, { familyName: string, pageCount: number, donationCount: number, donatedCents: number, goalCents: number }>()
  for (const page of detail) {
    const name = (page.familyName ?? '').trim() || 'Family'
    const current = byFamily.get(name) ?? { familyName: name, pageCount: 0, donationCount: 0, donatedCents: 0, goalCents: 0 }
    current.pageCount += 1
    current.donationCount += Number(page.donationCount) || 0
    current.donatedCents += Number(page.amount_raised) || 0
    current.goalCents += Number(page.donation_goal) || 0
    byFamily.set(name, current)
  }
  const summary = [...byFamily.values()].sort((a, b) => a.familyName.localeCompare(b.familyName, undefined, { sensitivity: 'base' }))
  const filename = `family_report_${familyName}_${reportFilenameDate()}`
  await downloadExcelWorkbook(filename, [
    {
      filename,
      sheetName: 'Summary',
      columns: [
        { header: 'Family', key: 'familyName', width: 24 },
        { header: 'Pages', key: 'pageCount', width: 12 },
        { header: 'Donations', key: 'donationCount', width: 14 },
        { header: 'Total donated ($)', key: 'totalDonated', width: 18 },
        { header: 'Goal', key: 'goal', width: 16 },
      ],
      rows: summary.map((family) => ({
        familyName: family.familyName,
        pageCount: family.pageCount,
        donationCount: family.donationCount,
        totalDonated: family.donatedCents / 100,
        goal: donationGoalFormat(family.goalCents),
      })),
      sumColumns: ['pageCount', 'donationCount', 'totalDonated'],
    },
    {
      filename,
      sheetName: 'Detail',
      columns: [
        { header: 'Family', key: 'familyName', width: 24 },
        { header: 'Page Name', key: 'pageName', width: 24 },
        { header: 'Advocate', key: 'advocateName', width: 20 },
        { header: 'Goal Met', key: 'goalMet', width: 16 },
        { header: 'Start Date', key: 'startDate', width: 14 },
        { header: 'Donations', key: 'donationCount', width: 14 },
        { header: 'Donated ($)', key: 'donated', width: 14 },
        { header: 'Goal', key: 'goal', width: 16 },
        { header: 'Goal Date', key: 'goalDate', width: 14 },
        { header: 'Duration', key: 'duration', width: 14 },
        { header: 'Status', key: 'status', width: 12 },
      ],
      rows: detail.map((page) => ({
        familyName: (page.familyName ?? '').trim(),
        pageName: `${page.page_first_name ?? ''} ${page.page_last_name ?? ''}`.trim(),
        advocateName: (page.name ?? '').trim(),
        goalMet: familyReportGoalMet(page),
        startDate: toExcelDate(page.start_date),
        donationCount: Number(page.donationCount) || 0,
        donated: (Number(page.amount_raised) || 0) / 100,
        goal: donationGoalFormat(page.donation_goal),
        goalDate: toExcelDate(page.deadline),
        duration: page.duration ?? '',
        status: page.status ?? '',
      })),
      sumColumns: ['donationCount', 'donated'],
    },
  ])
}
