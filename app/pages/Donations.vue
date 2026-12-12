<script lang="ts" setup>

/*  Ofek Shaltiel
*	ECS 3200
*	Carson's Village: Automated Family Page
*	EditPage.vue 
*	Allows the website administrator to see incoming and outgoing donations
*	Located under "/FamilyTransactionList/"
*/

definePageMeta({
  middleware: ["family-guard"]
})

import { dateFormat, donationFormat } from '@/utils'
import { downloadDonationReport } from '@/utils/reports'
import '@vuepic/vue-datepicker/dist/main.css';
import {
    Listbox,
    ListboxButton,
    ListboxOptions,
    ListboxOption,
} from '@headlessui/vue'
import type { User, Page, PageDonation, donation_payout, Family } from "@/types.d.ts"
import { ChevronUpIcon, ChevronDownIcon, ChevronUpDownIcon } from '@heroicons/vue/24/solid'
import { authClient } from '~/utils/auth-client';

const { data } = await authClient.useSession(useFetch);
const user = computed(() => data.value?.user || null)

const currentFamilyPageNumber = ref(0)
const isFamily = computed(() => user.value?.role === "family")

const familyListUrl = computed(() => {
  if (isFamily.value) {
    const familyId = user.value?.familyId
    return familyId ? `/api/family/${familyId}` : null
  }
  return '/api/family'
})

const { data: Families } = await useFetch<Family[]>(
  () => familyListUrl.value ?? '',
  {
    method: 'GET',
    default: () => [],
    immediate: computed(() => familyListUrl.value !== null),
    watch: [familyListUrl],

    // If 'api/family/:id is fetched, wrap inside array for consistency between apis
    transform: (input) => {
      return Array.isArray(input) ? input : [input];
    }
});

const currentFamilyCuid = ref("0")

watch(Families, (families) => {
  const list = families ?? []
  const selectedStillListed = list.some((family: Family) => family?.id == currentFamilyCuid.value)
  if (!selectedStillListed) {
    currentFamilyCuid.value = list[0]?.id || "0"
  }
}, { immediate: true })

const currentFamily = computed(() => Families.value?.find((family: Family) => family?.id == currentFamilyCuid.value) || {})

const emptyFamilyPages = () => ({
  Pagination: { total: 0 },
  data: [] as Page[],
})

const familyPagesFetch = useFetch('/api/family_pages', {
  method: 'GET',
  query: { family_cuid: currentFamilyCuid, page_number: currentFamilyPageNumber},
  watch: [currentFamilyCuid, currentFamilyPageNumber],
  default: emptyFamilyPages,
  transform: (input) => {
    if (!input || Array.isArray(input)) {
      return emptyFamilyPages()
    }
    return {
      Pagination: input.Pagination ?? { total: 0 },
      data: input.data ?? [],
    }
  },
});

const allFamilyPagesFetch = useFetch<Page[]>('/api/family_pages/all', {
  method: 'GET',
  query: { family_cuid: currentFamilyCuid },
  watch: [currentFamilyCuid],
  default: () => [] as Page[],
  transform: (input) => Array.isArray(input) ? input : [],
});

const donationsFetch = useFetch<PageDonation[]>('/api/family_donations', {
  method: 'GET',
  query: { family_cuid: currentFamilyCuid },
  watch: [currentFamilyCuid],
  default() {
    return [] as PageDonation[];
  },
});

const [
  { data: familyPages },
  { data: allFamilyPages },
  { data: donations },
] = await Promise.all([
  familyPagesFetch,
  allFamilyPagesFetch,
  donationsFetch,
])

const familyPagesLength = computed(() => familyPages.value?.Pagination?.total);
const currentPageCuid = ref("0");   // Initialize to "0" so default page filter is for all pages

// Interface to simplify rendering of page dropdown filter on donations table
interface pageDonationsItem {
  id: string;
  name: string;
  itemDisplay: string;
};
const pageDonationsList = computed<pageDonationsItem[]>(() => {
  const pageItems = (allFamilyPages.value ?? []).map((page: Page) => {
    return {
      id: page.id,
      name: `${page.page_first_name} ${page.page_last_name}`,
      itemDisplay: `${page.page_first_name}${page.page_last_name ? " " + page.page_last_name : ""} | ${donationFormat(page.amount_raised)}`
    } as pageDonationsItem
  })

  // Return formatted donation items with special item for no filtering
  return [
    {id: "0", name: "All", itemDisplay: "All"},
    ...pageItems
  ]
})
const currentPageDonationItem = computed<pageDonationsItem>(() =>
  pageDonationsList.value.find((item: pageDonationsItem) => item.id === currentPageCuid.value)
  ?? { id: "0", name: "All", itemDisplay: "All" }
)

const pageNameForReport = computed<string>(() => {
  if (currentPageCuid.value === "0") {
    return "all"
  }
  else {
    return currentPageDonationItem.value.name
      .trim()
      .replaceAll(' ', '_');
  }
})

const pageDonations = computed(() => {
  if (currentPageCuid.value === "0") {
    return donations.value
  } else {
    return donations.value.filter((donation: PageDonation) => donation.pageCuid === currentPageCuid.value) || [] as PageDonation[]
  }
})


// ------------------ Family Pagination -------------
watch(currentFamilyCuid, () => {
  currentFamilyPageNumber.value = 0
  currentPageCuid.value = "0"
})

const nextPage = () => { 
  if(currentFamilyPageNumber.value < ((familyPagesLength.value / 12) - 1)){
      currentFamilyPageNumber.value++
  } 
}

const prevPage = () => {
  if(currentFamilyPageNumber.value != 0){
      currentFamilyPageNumber.value--
  } 
}

</script>

<template>
  <div class="px-10">
    <!-- Pages Table -->
    <div class="flex mb-5 justify-between items-end">
      <CVLegend class="mt-10 pl-2">
        Family Pages
      </CVLegend>
      <div class="flex gap-5 pr-5">
        <p class="self-center">
          Family
        </p>
        <Listbox
          v-model="currentFamilyCuid"
          as="div"
          class="shadow-sm border border-1 rounded-lg"
        >
          <div class="relative">
            <Transition
              leave-active-class="transition ease-in duration-100"
              leave-from-class="opacity-100"
              leave-to-class="opacity-0"
            />
            <ListboxOptions as="div" class="w-full absolute z-10 mt-10 bg-white shadow-lg max-h-60 rounded-md px-2 py-1 text-base ring-1 ring-black ring-opacity-5 overflow-auto focus:outline-none sm:text-sm">
              <ListboxOption
                v-for="Family in Families"
                :key="Family.id"
                :value="Family.id"
                as="div"
                class="px-2 border border-grey-500 py-1 my-1"
              >
                {{ Family.family_name }}
              </ListboxOption>
            </ListboxOptions>
          </div>
          <ListboxButton class="text-left bg-white relative rounded-md pl-2 pr-10 py-2 sm:text-sm w-96">
            {{ currentFamilyCuid ? currentFamily.family_name : 'Select Family' }}
          </ListboxButton>
        </Listbox>
      </div>
    </div>
    <table class="mt-5 w-full">
      <thead>
        <tr class="text-white">
          <th class="px-8 bg-primary-500 rounded-tl-3xl w-[33.33%] overflow-hidden">
            Page Name
          </th>
          <th class="px-8 bg-primary-500">
            Start Date
          </th>
          <th class="px-8 bg-primary-500">
            Last Donation
          </th>
          <th class="px-8 bg-primary-500">
            Goal Met
          </th>
          <th class="font-poppins font-bold rounded-tr-3xl px-8 bg-primary-500 w-[33.33%]">
            Raised
          </th>
        </tr>
        <tr
          v-for="(item, i) in familyPages?.data ?? []"
          :key="i"
          :class="{'bg-gray-200': (i+1) % 2}"
        >
          <td class="font-poppins text-gray-dark font-bold text-center">
            {{ item?.page_first_name + " " + item?.page_last_name }}
          </td>
          <td class="font-poppins text-gray-dark font-bold text-center">
            {{ dateFormat(item?.start_date, true) }}
          </td>
          <td class="font-poppins text-gray-dark font-bold text-center">
            {{ item.last_donation_date ? dateFormat(item?.last_donation_date, true) : "No Donations" }}
          </td>
          <td class="font-poppins text-gray-dark font-bold text-center">
            {{ item?.donation_status }}
          </td>
          <td class="font-poppins text-gray-dark font-bold text-center">
            {{ donationFormat(item.amount_raised) }}
          </td>
        </tr>
      </thead>
    </table>
    <div class="mb-5 flex flex-wrap gap-2 place-content-center">
      <div class="px-2 mt-2">
        <button @click="prevPage">
          &lt;
        </button>
      </div>
      <div class="px-2 mt-2">
        <p>{{ currentFamilyPageNumber + 1 }}</p>
      </div>
      <div class="px-2 mt-2">
        <button @click="nextPage">
          >
        </button>
      </div>
    </div>

    <!-- Donations Table -->
    <div class="flex mb-5 justify-between items-end">
      <CVLegend class="mt-10 ml-2">
        Family Donations
      </CVLegend>
      <div class="flex gap-5 pr-5">
        <p class="self-center">
          Page
        </p>
        <Listbox
          v-model="currentPageCuid"
          as="div"
          class="shadow-sm border border-1 rounded-lg"
        >
          <div class="relative">
            <Transition
              leave-active-class="transition ease-in duration-100"
              leave-from-class="opacity-100"
              leave-to-class="opacity-0"
            />
            <ListboxOptions as="div" class="w-full absolute z-10 mt-10 bg-white shadow-lg max-h-60 rounded-md px-2 py-1 text-base ring-1 ring-black ring-opacity-5 overflow-auto focus:outline-none sm:text-sm">
              <ListboxOption
                v-for="pageItem in pageDonationsList"
                :key="pageItem.id"
                :value="pageItem.id"
                as="div"
                class="px-2 border border-grey-500 py-1 my-1"
              >
                {{ pageItem.itemDisplay }}
              </ListboxOption>
            </ListboxOptions>
          </div>
          <ListboxButton class="text-left bg-white relative rounded-md pl-2 pr-10 py-2 sm:text-sm w-96">
            {{ currentPageDonationItem.name }}
          </ListboxButton>
        </Listbox>
      </div>
    </div>
    <table class="my-5 w-full">
      <thead>
        <tr class="text-white">
          <th class="px-8 bg-primary-500 rounded-tl-3xl w-1/2 overflow-hidden">
            Name
          </th>
          <th class="px-8 bg-primary-500">
            Page Name
          </th>
          <th class="px-8 bg-primary-500">
            Email
          </th>
          <th class="px-8 bg-primary-500">
            Donated
          </th>
          <th class="px-8 w-1/2 rounded-tr-3xl bg-primary-500">
            Amount
          </th>
        </tr>
        <tr
          v-for="(item, i) in pageDonations"
          :key="i"
          :class="{'bg-gray-200': (i+1) % 2}"
        >
          <td class="font-poppins text-gray-dark font-bold text-center">
            {{ !item.donorLastName ? `${item.donorFirstName}` : `${item.donorFirstName} ${item.donorLastName}` }}
          </td>
          <td class="font-poppins text-gray-dark font-bold text-center">
            {{ item.Page?.page_first_name + " " + item.Page?.page_last_name }}
          </td>
          <td class="font-poppins text-gray-dark font-bold text-center">
            {{ item.donorEmail }}
          </td>
          <td class="font-poppins text-gray-dark font-bold text-center">
            {{ dateFormat(item.donationInitiated, true) }}
          </td>
          <td class="font-poppins text-gray-dark font-bold text-center">
            {{ donationFormat(item.amount) }}
          </td>
        </tr>
      </thead>
    </table>
    <button
      type="button"
      class="transition h-[50px] w-[140px] text-white font-bold rounded-[100px] duration-300 bg-secondary-500 hover:bg-green-600 mr-9 mt-16 p-6 px-6 pr-6 pt-3 pb-3 cursor-pointer border-0 bg-secondary-500"
      @click="downloadDonationReport(pageDonations, pageNameForReport, currentPageCuid === '0')"
    >
      Download
    </button>
    <div class="pb-10" />
  </div>
</template>
