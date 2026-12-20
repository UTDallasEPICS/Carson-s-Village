<script lang="ts" setup>

/*
* Shalin Shrestha
*	ECS 2200
*	Carson's Village: Automated Family Page
*	Pages.vue 
* Allows users to search for a page(s) by name
*	Located under "/Search"
*/

import type { Page, User } from '@/types.d.ts'
import { ChevronUpIcon, ChevronDownIcon, ChevronUpDownIcon } from '@heroicons/vue/24/solid'
import { authClient } from '~/utils/auth-client';

const { data } = await authClient.useSession(useFetch);
const user = computed(() => data.value?.user || null)

const currentPage = ref(0)
const lastPage = ref(0)
const pages = ref<Page[]>([])

const router = useRoute();
const toSearch = ref(false)
const isLoggedIn = computed(() => !!user.value?.id )
// We use the search query from the url from nav based searches, and we use the input field when on the search page.
// to call /api/pages

//page sorting
const searchQueryInput = ref("");
const totalLength = ref(0)
const order = ref('')
const OrderField = ref('')
  
type paginated_results = {
  data: Page[]
  Pagination: {
    total: number
  }
  unsorted_data: Page[]
}

function SortCV(pages:any, OrderFields:string){
  OrderField.value = OrderFields as string
  if (order.value === ''){
    order.value = 'desc'
   } else if (order.value === 'desc') {
    order.value = 'asc'
   } else if (order.value === 'asc') {
    OrderField.value = ''
    order.value = ''
   }
   pageSearch(searchQueryInput.value)
}

// Method to populate search results for pages
const pageSearch = async(searchQuery: string) => { 
    const { data: pageData } = await useFetch<paginated_results>('/api/page/search', {
    method: 'GET',
    query: {searchQuery: searchQuery, page_number: currentPage.value, isPageList: 0, sortedColumn:OrderField.value, order:order.value},
    watch: [currentPage]
})
    // api/pages returns both the pages 12 at a time and the length for upper bounds checking
    if(OrderField.value) {
      pages.value = pageData.value?.data as unknown as Page[]
    } else {
      pages.value = pageData.value?.unsorted_data as unknown as Page[]
    }
    totalLength.value = pageData.value?.Pagination.total as unknown as number
}

// Pagination control, move the page counter forwards and backwards and searches
const nextPage = () => { 
  console.log(totalLength.value / 12)
    if(currentPage.value < ((totalLength.value / 12) - 1)){
        currentPage.value++
        pageSearch(searchQueryInput.value)
    } 
}
const prevPage = () => {
    if(currentPage.value != 0){
        currentPage.value--
        pageSearch(searchQueryInput.value)
    } 
}

// Calling the search method using the url from the nav when the user searches from the nav. This is only called once.
onMounted(() => { 
  if(isLoggedIn.value) { 
    pageSearch((router.query.search as string).trim())    
    searchQueryInput.value = (router.query.search as string).trim()
    console.log(searchQueryInput.value)
  }
})

const searchOnEnter = () => {
  currentPage.value = 0; // Reset current page to 0
  pageSearch(searchQueryInput.value); // Trigger search
}


</script>




<template>
  <div
    v-if="isLoggedIn"
    class="container mx-auto"
  >
    <h1 class="text-2xl indent-8 mt-2">
      Memorial Page Search
    </h1>
    <br>
    <legend class="text-m indent-8">
      Search memorial pages
    </legend>
    <input
      v-model.trim="searchQueryInput"
      class="border border-gray-300 py-2 px-4 ml-8 rounded-lg focus:outline-none focus:border-black-500"
      type="search"
      placeholder=" "
      @keyup.enter="searchOnEnter"
    >
    <button
      class="text-m bg-gray-300 p-2 mt-1 mb-2"
      @click="currentPage=0; pageSearch(searchQueryInput)"
    >
      SEARCH
    </button>
    <div class="container" />
    <br>
    <b class="ml-8 text-xl">     Search Results </b>
    <table class="w-full">
      <thead>
        <tr class="text-white">
          <th class="px-8 bg-primary-500 rounded-tl-3xl items-center justify-center w-1/3">
            <button @click="SortCV(pages, 'page_last_name')">
              Page &nbsp;
            </button>
            <span
              v-if="order === 'asc' && OrderField==='page_last_name'"
              class="pr-1 pt-1"
            ><ChevronUpIcon class="h-6 inline-flex" /></span>
            <span
              v-else-if="order === 'desc' && OrderField==='page_last_name'"
              class="pr-1 pt-1"
            ><ChevronDownIcon class="h-6 inline-flex" /></span>
            <span
              v-else
              class="pr-1 pt-1"
            ><ChevronUpDownIcon class="h-6 inline-flex" /></span>
          </th>
          <th class="px-8 bg-primary-500 justify-center w-1/3">
            <button @click="SortCV(pages, 'donation_goal')">
              Donation Goal &nbsp;
            </button>
            <span
              v-if="order === 'asc' && OrderField==='donation_goal'"
              class="pr-1 pt-1"
            ><ChevronUpIcon class="h-6 inline-flex" /></span>
            <span
              v-else-if="order === 'desc' && OrderField==='donation_goal'"
              class="pr-1 pt-1"
            ><ChevronDownIcon class="h-6 inline-flex" /></span>
            <span
              v-else
              class="pr-1 pt-1"
            ><ChevronUpDownIcon class="h-6 inline-flex" /></span>
          </th>
          <th class="px-8 bg-primary-500 rounded-tr-3xl justify-center w-1/3">
            <button @click="SortCV(pages, 'deadline')">
              Deadline &nbsp;
            </button>
            <span
              v-if="order === 'asc' && OrderField==='deadline'"
              class="pr-1 pt-1"
            ><ChevronUpIcon class="h-6 inline-flex" /></span>
            <span
              v-else-if="order === 'desc' && OrderField==='deadline'"
              class="pr-1 pt-1"
            ><ChevronDownIcon class="h-6 inline-flex" /></span>
            <span
              v-else
              class="pr-1 pt-1"
            ><ChevronUpDownIcon class="h-6 inline-flex" /></span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(page, i) in pages"
          :class="{'bg-gray-200': (i+1) % 2}"
        >
          <td class="text-center">
            <NuxtLink :to="`/Page/${page.cuid}`">
              {{ page.page_first_name + " " + page.page_last_name }}
            </NuxtLink>
          </td>
          <td class="text-center">
            {{ donationGoalFormat(page.donation_goal) }}
          </td>
          <td class="text-center">
            {{ dateFormat(page.deadline) }}
          </td>
        </tr>
      </tbody>
    </table>
    <div class="ml-9 mb-9 py-7 flex flex-wrap gap-2 place-content-center">
      <div class="px-2 mt-2">
        <button @click="prevPage">
          &lt;
        </button>
      </div>
      <div class="px-2 mt-2">
        <p>{{ currentPage + 1 }}</p>
      </div>
      <div class="px-2 mt-2">
        <button @click="nextPage">
          >
        </button>
      </div>
    </div>
  </div>
  <div v-else class="flex items-center justify-center w-full h-[60vh] text-3xl">
    <p
      class="text-center w-shrink"
    >
      Welcome and thank you for supporting one of the families in our Village.
    </p>
  </div>
</template>

<style scoped>
</style>
