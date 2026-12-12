<script lang="ts" setup>
import { dateFormat, donationFormat, donationGoalFormat } from '~/utils/index'

definePageMeta({ middleware: ['admin-guard'] })

const { data, error } = await useFetch('/api/userActivity')

const denied = computed(() => error.value?.statusCode === 401)
</script>

<template>
  <div>
    <h1
      class="text-white w-full m-0 text-3xl font-poppins font-bold text-center drop-shadow-sm p-10 sm:text-5xl text-shadow-[3px_3px_4px_rgb(0_0_0_/_0.25)] bg-primary-500"
    >
      User activity
    </h1>

    <p
      v-if="denied"
      class="mx-auto mt-6 max-w-[1100px] px-4 text-red-600"
    >
      You do not have access to this report.
    </p>
    <p
      v-else-if="error"
      class="mx-auto mt-6 max-w-[1100px] px-4 text-red-600"
    >
      Could not load the user activity report.
    </p>

    <div
      v-else-if="data"
      class="container bg-white mx-auto mt-4 max-w-[1100px] px-2 pb-8"
    >
      <p class="mb-4 font-poppins">
        Active users: {{ data.activeUserCount }}
      </p>

      <table class="table-auto w-full border-separate border-spacing-0 rounded-t-xl border border-primary-500 overflow-hidden text-center">
        <thead>
          <tr>
            <th class="h-[50px] font-poppins font-bold p-2 bg-primary-500 text-white">
              Name
            </th>
            <th class="h-[50px] font-poppins font-bold p-2 bg-primary-500 text-white">
              Email
            </th>
            <th class="h-[50px] font-poppins font-bold p-2 bg-primary-500 text-white">
              Active
            </th>
            <th class="h-[50px] font-poppins font-bold p-2 bg-primary-500 text-white">
              Families
            </th>
            <th class="h-[50px] font-poppins font-bold p-2 bg-primary-500 text-white">
              Pages
            </th>
            <th class="h-[50px] font-poppins font-bold p-2 bg-primary-500 text-white">
              Total raised
            </th>
          </tr>
        </thead>
        <tbody>
          <template
            v-for="advocate in data.advocates"
            :key="advocate.id"
          >
            <tr>
              <td class="p-2 border-b border-primary-500">
                {{ advocate.name }}
              </td>
              <td class="p-2 border-b border-primary-500">
                {{ advocate.email }}
              </td>
              <td class="p-2 border-b border-primary-500">
                {{ advocate.isActive ? 'Yes' : 'No' }}
              </td>
              <td class="p-2 border-b border-primary-500">
                {{ advocate.familyCount }}
              </td>
              <td class="p-2 border-b border-primary-500">
                {{ advocate.pageCount }}
              </td>
              <td class="p-2 border-b border-primary-500">
                {{ donationFormat(advocate.totalRaisedCents) }}
              </td>
            </tr>
            <tr>
              <td
                colspan="6"
                class="p-2 border-b border-primary-500"
              >
                <p
                  v-if="advocate.pages.length === 0"
                  class="text-sm"
                >
                  No pages
                </p>
                <table
                  v-else
                  class="table-auto w-full border-separate border-spacing-0 text-center"
                >
                  <thead>
                    <tr>
                      <th class="font-poppins font-bold p-2 bg-primary-500 text-white">
                        Family
                      </th>
                      <th class="font-poppins font-bold p-2 bg-primary-500 text-white">
                        Page
                      </th>
                      <th class="font-poppins font-bold p-2 bg-primary-500 text-white">
                        Goal
                      </th>
                      <th class="font-poppins font-bold p-2 bg-primary-500 text-white">
                        Raised
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr
                      v-for="page in advocate.pages"
                      :key="page.id"
                    >
                      <td class="p-2">
                        {{ page.familyName }}
                      </td>
                      <td class="p-2">
                        {{ page.pageName }}
                      </td>
                      <td class="p-2">
                        {{ donationGoalFormat(page.goalCents) }}
                      </td>
                      <td class="p-2">
                        {{ donationFormat(page.raisedCents) }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
      <div class="border rounded-b-xl border-primary-500 w-full bg-primary-500 h-[50px] mb-8" />

      <h2 class="mb-3 text-xl font-poppins font-bold">
        No activity in 180 days
      </h2>
      <p
        v-if="data.inactiveCandidates.length === 0"
        class="text-sm"
      >
        No active users are past 180 days without a session.
      </p>
      <table
        v-else
        class="table-auto w-full border-separate border-spacing-0 rounded-t-xl border border-primary-500 overflow-hidden text-center"
      >
        <thead>
          <tr>
            <th class="h-[50px] font-poppins font-bold p-2 bg-primary-500 text-white">
              Name
            </th>
            <th class="h-[50px] font-poppins font-bold p-2 bg-primary-500 text-white">
              Email
            </th>
            <th class="h-[50px] font-poppins font-bold p-2 bg-primary-500 text-white">
              Role
            </th>
            <th class="h-[50px] font-poppins font-bold p-2 bg-primary-500 text-white">
              Last active
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="candidate in data.inactiveCandidates"
            :key="candidate.id"
          >
            <td class="p-2 border-b border-primary-500">
              {{ candidate.name }}
            </td>
            <td class="p-2 border-b border-primary-500">
              {{ candidate.email }}
            </td>
            <td class="p-2 border-b border-primary-500">
              {{ candidate.role }}
            </td>
            <td class="p-2 border-b border-primary-500">
              {{ candidate.lastActiveAt ? dateFormat(candidate.lastActiveAt) : 'Never' }}
            </td>
          </tr>
        </tbody>
      </table>
      <div
        v-if="data.inactiveCandidates.length > 0"
        class="border rounded-b-xl border-primary-500 w-full bg-primary-500 h-[50px]"
      />
    </div>
  </div>
</template>
