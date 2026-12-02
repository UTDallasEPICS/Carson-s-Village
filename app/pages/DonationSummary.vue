<script lang="ts" setup>
import { downloadExcelWorkbook } from '~/utils/excel'

definePageMeta({ middleware: ['advocate-guard'] })

const headers = useRequestHeaders(['cookie'])
const { data, error } = await useFetch('/api/donationSummary', { headers })

const accessDenied = computed(() => error.value?.statusCode === 401)

function reportFilenameDate(date = new Date()): string {
  const formatted = dateFormat(date.toString(), true).replaceAll('/', '-')
  const [month = '', day = '', year = ''] = formatted.split('-')
  const formatedMonth = parseInt(month) >= 10 ? month : `0${month}`
  const formatedDay = parseInt(day) >= 10 ? day : `0${day}`
  return `${year}-${formatedMonth}-${formatedDay}`
}

async function downloadSummary() {
  const summary = data.value
  if (!summary) return
  await downloadExcelWorkbook(`donation_summary_${reportFilenameDate()}`, [
    {
      filename: `donation_summary_${reportFilenameDate()}`,
      sheetName: 'Summary',
      columns: [
        { header: 'Family', key: 'familyName', width: 24 },
        { header: 'Donations', key: 'donationCount', width: 14 },
        { header: 'Total donated ($)', key: 'totalDonated', width: 18 },
        { header: 'Goal', key: 'goal', width: 16 },
      ],
      rows: summary.families.map((family) => ({
        familyName: family.familyName,
        donationCount: family.donationCount,
        totalDonated: family.donatedCents / 100,
        goal: donationGoalFormat(family.goalCents),
      })),
      sumColumns: ['donationCount', 'totalDonated'],
    },
    {
      filename: `donation_summary_${reportFilenameDate()}`,
      sheetName: 'Detail',
      columns: [
        { header: 'Family', key: 'familyName', width: 24 },
        { header: 'Page', key: 'pageName', width: 24 },
        { header: 'Donations', key: 'donationCount', width: 14 },
        { header: 'Total donated ($)', key: 'totalDonated', width: 18 },
        { header: 'Goal', key: 'goal', width: 16 },
      ],
      rows: summary.pages.map((page) => ({
        familyName: page.familyName,
        pageName: page.pageName,
        donationCount: page.donationCount,
        totalDonated: page.donatedCents / 100,
        goal: donationGoalFormat(page.goalCents),
      })),
      sumColumns: ['donationCount', 'totalDonated'],
    },
  ])
}
</script>

<template>
  <div>
    <div
      class="text-white w-full m-0 text-3xl font-poppins font-bold text-center drop-shadow-sm p-10 sm:text-5xl text-shadow-[3px_3px_4px_rgb(0_0_0_/_0.25)] bg-[#5aadc2]"
    >
      Donation Summary
    </div>

    <p v-if="accessDenied" class="px-4 py-6">
      You do not have access to this report.
    </p>
    <p v-else-if="error" class="px-4 py-6">
      Could not load the donation summary.
    </p>

    <div v-else-if="data" class="px-4 py-6">
      <p class="mb-4 flex flex-wrap gap-x-6 gap-y-1">
        <span>Families: {{ data.totals.familyCount }}</span>
        <span>Pages: {{ data.totals.pageCount }}</span>
        <span>Donations: {{ data.totals.donationCount }}</span>
        <span>Donated: {{ donationFormat(data.totals.donatedCents) }}</span>
        <span>Goal: {{ donationGoalFormat(data.totals.goalCents) }}</span>
      </p>

      <button
        type="button"
        class="text-white px-4 py-2 rounded-full transition duration-300 bg-orange-999 hover:bg-green-600"
        @click="downloadSummary"
      >
        Download Excel
      </button>

      <h2 class="mt-8 mb-2 font-poppins font-bold">
        Summary
      </h2>
      <table class="table-auto border-separate border-spacing-0 rounded-t-xl border border-[#5aadc2] overflow-hidden">
        <thead>
          <tr>
            <th class="bg-[#5aadc2] text-white font-poppins font-bold p-2 text-left">
              Family
            </th>
            <th class="bg-[#5aadc2] text-white font-poppins font-bold p-2 text-left">
              Donations
            </th>
            <th class="bg-[#5aadc2] text-white font-poppins font-bold p-2 text-left">
              Total donated
            </th>
            <th class="bg-[#5aadc2] text-white font-poppins font-bold p-2 text-left">
              Goal
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="family in data.families" :key="family.familyId">
            <td class="p-2">
              {{ family.familyName }}
            </td>
            <td class="p-2">
              {{ family.donationCount }}
            </td>
            <td class="p-2">
              {{ donationFormat(family.donatedCents) }}
            </td>
            <td class="p-2">
              {{ donationGoalFormat(family.goalCents) }}
            </td>
          </tr>
        </tbody>
      </table>

      <h2 class="mt-8 mb-2 font-poppins font-bold">
        Detail
      </h2>
      <table class="table-auto border-separate border-spacing-0 rounded-t-xl border border-[#5aadc2] overflow-hidden">
        <thead>
          <tr>
            <th class="bg-[#5aadc2] text-white font-poppins font-bold p-2 text-left">
              Family
            </th>
            <th class="bg-[#5aadc2] text-white font-poppins font-bold p-2 text-left">
              Page
            </th>
            <th class="bg-[#5aadc2] text-white font-poppins font-bold p-2 text-left">
              Donations
            </th>
            <th class="bg-[#5aadc2] text-white font-poppins font-bold p-2 text-left">
              Total donated
            </th>
            <th class="bg-[#5aadc2] text-white font-poppins font-bold p-2 text-left">
              Goal
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="page in data.pages" :key="page.pageId">
            <td class="p-2">
              {{ page.familyName }}
            </td>
            <td class="p-2">
              {{ page.pageName }}
            </td>
            <td class="p-2">
              {{ page.donationCount }}
            </td>
            <td class="p-2">
              {{ donationFormat(page.donatedCents) }}
            </td>
            <td class="p-2">
              {{ donationGoalFormat(page.goalCents) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
