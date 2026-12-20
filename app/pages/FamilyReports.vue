<script setup lang='ts'>
  // todo: add number of family family pages an advocate is responsible, total amount raised by the families an advocate is responsible for
  //import { Family } from '@prisma/client'; 
  import type { Family } from '@/types.d.ts'
  import {
    Listbox,
    ListboxButton,
    ListboxOption,
    ListboxOptions,
    Popover,
    PopoverButton,
    PopoverPanel,
  } from '@headlessui/vue'
  import { FunnelIcon } from '@heroicons/vue/24/outline'
  import { authClient } from '~/utils/auth-client';
  import { downloadFamilyReport, familyReportGoalMet, type FamilyReportPage } from '~/utils/reports';

  const { data } = await authClient.useSession(useFetch);
  const user = computed(() => data.value?.user || null)

  definePageMeta({
    middleware: ["advocate-guard"]
  })
  
  const isAdminAdvocate = computed(() => user.value?.role == "advocate" || user.value?.role == "admin" )
  const ALL_FAMILIES_ID = '0'
  const { data: Families } = await useFetch<Family[]>('/api/family', {
    method: 'GET',
    default: () => [],
    transform: (input) => Array.isArray(input) ? input : [input],
  })
  const currentFamilyCuid = ref(ALL_FAMILIES_ID)
  const familyOptions = computed(() => [
    { id: ALL_FAMILIES_ID, family_name: 'All Families' },
    ...(Families.value ?? []),
  ])
  const currentFamilyLabel = computed(() =>
    familyOptions.value.find((family) => family.id === currentFamilyCuid.value)?.family_name ?? 'All Families'
  )
  const familyNameForReport = computed(() => {
    if (currentFamilyCuid.value === ALL_FAMILIES_ID) return 'all'
    const name = currentFamilyLabel.value.trim().replaceAll(/[\s/\\]+/g, '_')
    return name || 'family'
  })
  const families = ref<Family[]>([]);
  const familiesRaw = ref<Family[]>([])
  const summaryOpen = ref(false)
  const { data: donationSummary } = await useFetch('/api/donationSummary', {
    headers: useRequestHeaders(['cookie']),
  })
  const donationCountByPage = computed(() => {
    const counts = new Map<string, number>()
    for (const page of donationSummary.value?.pages ?? []) counts.set(page.pageId, page.donationCount)
    return counts
  })
  const selectionPages = computed(() => {
    const rows: FamilyReportPage[] = []
    for (const family of familiesRaw.value ?? []) {
      for (const page of family.Pages ?? []) {
        rows.push({
          ...page,
          familyName: family.family_name,
          name: family.AdvocateResponsible?.name,
          donationCount: donationCountByPage.value.get(page.id) ?? 0,
        })
      }
    }
    return rows
  })
  const selectionStats = computed(() => {
    let donationCount = 0
    let donatedCents = 0
    let goalCents = 0
    for (const page of selectionPages.value) {
      donationCount += Number(page.donationCount) || 0
      donatedCents += Number(page.amount_raised) || 0
      goalCents += Number(page.donation_goal) || 0
    }
    return { pageCount: selectionPages.value.length, donationCount, donatedCents, goalCents }
  })
  const currentPage = ref(0);
  const totalLength = ref(0)
  const pageFilter = ref('active')
  const start_date = ref(new Date("1/01/2023"))
  const end_date = ref(new Date())
  const endDate = new Date();
  const startDate = new Date(new Date().setDate(endDate.getDate() - 31));
  
  const rowCountOptions = [20, 50, 100]
  const dimensions = ref(20)
  const date_ranged = ref(false)
  const date = ref([startDate, endDate])
  date.value = [startDate, endDate]
  const date_field = ref("start_date")
  // The next three watches respond to changing the top input, date field, and date range and reload reports accordingly
  watch(dimensions, async() => {
    currentPage.value = 0
    await loadReports()
  })
  watch(date_field, async() => {
    currentPage.value = 0
    await loadReports()
  })
  watch(currentFamilyCuid, async () => {
    currentPage.value = 0
    await loadReports()
  })

  const setDateRange = (event: Event) => {
    date_ranged.value = (event.target as HTMLInputElement).checked
    currentPage.value = 0
    loadReports()
  }

  // loads family report data from the families database table and joins pages to the advocate responsible
  // Additionally, if the user presses display date ranged, the UI table filters by a certain date range specified by start_date and end_date on the date_field
  const loadReports = async () => {
    if(isAdminAdvocate) { 
        const { data: familiesData } = await useFetch('/api/familiesReports', {
        method: 'GET', 
        query: { page_number: currentPage, dimensions, start_date: date.value[0].toISOString(), end_date: date.value[1].toISOString(), date_field: date_field.value, family_cuid: currentFamilyCuid.value },
        watch: [currentPage, date, date_field, currentFamilyCuid]
        });
        
        if(date_ranged.value) {
          families.value = familiesData.value?.date_ranged_pages as unknown as Family[]
          totalLength.value = familiesData.value?.Pagination.total_date_ranged as unknown as number
        } else {
          families.value = familiesData.value?.paginated_pages as unknown as Family[]
          totalLength.value = familiesData.value?.Pagination.total as unknown as number
        }
        
        // gathering the family data into an array of family pages and their advocate responsible
        familiesRaw.value = familiesData.value?.all_families as unknown as Family[]
    }
  }

  const nextPage = async () => {
    if(currentPage.value < ((totalLength.value / dimensions.value) - 1)) {
      currentPage.value++
      await loadReports()
    }
  }

  const prevPage = async () => {
    if(currentPage.value != 0) {
      currentPage.value--
      await loadReports()
    }
  }

  // Invoke the initial data loading
  await loadReports();
</script>

<template>
  <div>
    <div class="gap-2 justify-center cols-2 mt-6 ml-10 mr-6">
      <div class="flex items-center justify-between gap-4">
        <div class="flex items-center pl-3 gap-8 font-bold">
          <div
            :class="{'text-secondary-500 underline underline-offset-2 decoration-2': pageFilter === 'active'}"
            @click="pageFilter = 'active'"
          >
            Active
          </div>
          <div
            :class="{'text-secondary-500 underline underline-offset-2 decoration-2': pageFilter === 'archived'}"
            @click="pageFilter = 'archived'"
          >
            Archived
          </div>
          <div
            :class="{'text-secondary-500 underline underline-offset-2 decoration-2': pageFilter === 'all'}"
            @click="pageFilter = 'all'"
          >
            All
          </div>
        </div>
        <div class="flex shrink-0 items-center gap-4 mr-16">
          <button
            type="button"
            class="text-white px-4 py-2 rounded-full transition duration-300 bg-secondary-500 hover:bg-green-600"
            @click="summaryOpen = true"
          >
            Summary
          </button>
          <p class="font-bold">
            Family
          </p>
          <Listbox
            v-model="currentFamilyCuid"
            as="div"
            class="rounded-lg border border-1 shadow-sm"
          >
            <div class="relative">
              <ListboxOptions
                as="div"
                class="absolute z-10 mt-10 max-h-60 w-full overflow-auto rounded-md bg-white px-2 py-1 text-base shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none sm:text-sm"
              >
                <ListboxOption
                  v-for="family in familyOptions"
                  :key="family.id"
                  :value="family.id"
                  as="div"
                  class="my-1 border border-grey-500 px-2 py-1"
                >
                  {{ family.family_name }}
                </ListboxOption>
              </ListboxOptions>
            </div>
            <ListboxButton class="relative w-96 rounded-md bg-white py-2 pl-2 pr-10 text-left sm:text-sm">
              {{ currentFamilyLabel }}
            </ListboxButton>
          </Listbox>
          <Popover class="relative">
            <PopoverButton
              class="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#c4c4c4] bg-white text-gray-700"
              aria-label="Filters"
            >
              <FunnelIcon class="h-5 w-5" />
            </PopoverButton>
            <PopoverPanel class="absolute right-0 z-30 mt-2 w-72 rounded-md bg-white p-3 shadow-lg ring-1 ring-black/5">
              <p class="text-xs font-semibold uppercase tracking-wide text-gray-500">
                Date
              </p>
              <label class="mt-2 flex items-center gap-2 py-1 text-sm">
                <input
                  :checked="date_ranged"
                  type="checkbox"
                  @change="setDateRange"
                >
                Apply date range
              </label>
              <select
                v-model="date_field"
                class="mt-1 w-full rounded-md border border-[#c4c4c4] bg-white p-2 text-sm outline-0"
              >
                <option value="deadline">Goal Date</option>
                <option value="start_date">Start Date</option>
                <option value="goal_met_date">Goal Met Date</option>
              </select>
              <CVDatepicker
                v-model="date"
                range
                :teleport="false"
                @update:model-value="date_ranged = true; currentPage = 0; loadReports()"
              />
            </PopoverPanel>
          </Popover>
        </div>
      </div>
      <div
        v-if="isAdminAdvocate"
        class="report-scroll mt-[1.25rem]"
      >
      <table class="w-full border-spacing-[0] border-collapse text-center">
        <thead style="color: white;">
          <tr>
            <th class="bg-primary-500 p-4 rounded-tl-xl">
              Page Name
            </th>
            <th class="bg-primary-500 p-4">
              Advocate
            </th>
            <th class="bg-primary-500 p-4">
              Goal Met
            </th>
            <th class="bg-primary-500 p-4">
              Start Date
            </th>
            <th class="bg-primary-500 p-4">
              Donations
            </th>
            <th class="bg-primary-500 p-4">
              Donated
            </th>
            <th class="bg-primary-500 p-4">
              Goal
            </th>
            <th class="bg-primary-500 p-4 rounded-tr-xl">
              Goal Date
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="page in (pageFilter === 'all' ? families : families?.filter(page => pageFilter === 'active' ? page.status === 'active' : page.status !== 'active'))"
            :key="page.id"
          >
            <td class="py-4">
              {{ page.page_first_name + " " + page.page_last_name }}
            </td>
            <td class="py-4">
              <AdvocateName
                :name="page.Family?.AdvocateResponsible?.name"
                :is-active="page.Family?.AdvocateResponsible?.isActive"
                empty-label="No Advocate Assigned"
              />
            </td>
            <td class="py-4">
              {{ familyReportGoalMet(page) }}
            </td>
            <td class="py-4">
              {{ dateFormat(page.start_date, true) }}
            </td>
            <td class="py-4">
              {{ donationCountByPage.get(page.id) ?? 0 }}
            </td>
            <td class="py-4">
              {{ donationFormat(page.amount_raised) }}
            </td>
            <td class="py-4">
              {{ donationGoalFormat(page.donation_goal) }}
            </td>
            <td class="py-4">
              {{ dateFormat(page.deadline, true) }}
            </td>
          </tr>
        </tbody>
      </table>
      </div>
      <div class="border rounded-b-xl border-primary-500 w-full bg-primary-500 h-[50px]" />
    </div>
  </div>
  
  <!-- Pagination Controls -->
  <div class="mb-9 py-7 grid grid-cols-[1fr_auto_1fr] items-center">
    <div class="ml-10">
      <button
        type="button"
        class="transition text-white font-bold rounded-[100px] duration-300 bg-secondary-500 hover:bg-green-600 px-6 py-2 cursor-pointer border-0 bg-secondary-500"
        @click="downloadFamilyReport(selectionPages, familyNameForReport)"
      >
        Download
      </button>
    </div>
    <div class="flex flex-wrap items-center gap-4">
    <label class="flex items-center gap-2 text-sm">
      Rows
      <select
        v-model.number="dimensions"
        class="rounded-md border border-[#c4c4c4] bg-white px-2 py-1"
      >
        <option
          v-for="count in rowCountOptions"
          :key="count"
          :value="count"
        >
          {{ count }}
        </option>
      </select>
    </label>
    <div class="col-md-10 px-2 mt-2">                    
      <button @click="prevPage">                         
        &lt;                                             
      </button>                                          
    </div>                                               
    <div class="col-md-10 px-2 mt-2">                    
      <p>{{ currentPage + 1 }}</p>                       
    </div>                                               
    <div class="col-md-10 px-2 mt-2">                    
      <button @click="nextPage">                         
        >                                                
      </button>                                          
    </div>
    </div>
    <div />
  </div>
  <div
    v-if="summaryOpen"
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
    @click.self="summaryOpen = false"
  >
    <div class="w-full max-w-md rounded-lg bg-white p-6 font-poppins">
      <h2 class="mb-4 text-center text-xl font-bold">
        {{ currentFamilyLabel }}
      </h2>
      <dl class="mx-auto grid w-max grid-cols-[max-content_auto] gap-x-8 gap-y-3 text-left [&_dd]:m-0 [&_dt]:m-0">
        <template v-if="selectionStats.pageCount !== 1">
          <dt>Page count</dt>
          <dd>{{ selectionStats.pageCount }}</dd>
        </template>
        <dt>Donation count</dt>
        <dd>{{ selectionStats.donationCount }}</dd>
        <dt>Donated amount</dt>
        <dd>{{ donationFormat(selectionStats.donatedCents) }}</dd>
        <dt>Total goal</dt>
        <dd>{{ donationGoalFormat(selectionStats.goalCents) }}</dd>
      </dl>
      <button
        type="button"
        class="mt-4 text-white px-4 py-2 rounded-full transition duration-300 bg-secondary-500 hover:bg-green-600"
        @click="summaryOpen = false"
      >
        Close
      </button>
    </div>
  </div>
</template>

<style scoped>
.report-scroll {
  max-height: 32rem;
  overflow: auto;
}

.report-scroll thead th {
  position: sticky;
  top: 0;
  z-index: 1;
}
</style>
