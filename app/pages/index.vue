<script lang="ts" setup>

/*
*	ECS 2200
*	Carson's Village: Automated Family Page
*	index.vue 
* Shows the admin and family profile depending on role
*	Located under "/index"
*/

import { formatPhoneForDisplay } from '~/utils/formatters';
import { authClient } from '~/utils/auth-client';

definePageMeta({
  middleware: ["family-guard"]
})

const { data } = await authClient.useSession(useFetch);
const user = computed(() => data.value?.user || null)

const isAdvocate = computed(() => user.value?.role == "advocate")
const isAdmin = computed(() => user.value?.role == 'admin')
const isFamily = computed(() => user.value?.role === 'family')
const familyId = user.value?.familyId
const canLoadAdvocate = isFamily.value && !!familyId && familyId !== '0'

const { data: familyData, status: familyStatus } = await useFetch(
  `/api/family/${familyId || '0'}`,
  { immediate: canLoadAdvocate },
)

const advocate = computed(() => {
  const record = familyData.value?.AdvocateResponsible
  if (!record || record.isActive !== true) return null
  return record
})

const advocateName = computed(() => advocate.value?.name?.trim() || '')
const advocateEmail = computed(() => advocate.value?.email?.trim() || '')
const advocatePhone = computed(() => formatPhoneForDisplay(advocate.value?.phone).trim())
</script>

<template>
  <div class=" container overflow-hidden mt-4 mx-auto">
    <div
      class="text-white w-full m-0 rounded-md bg-primary-500 py-2.5 text-center font-poppins text-lg font-semibold"
    >
      User Profile
    </div>
    <div class="flex flex-col justify-start gap-6 sm:grid sm:gap-10 sm:grid-rows-3 sm:grid-cols-2 sm:my-12">
      <TextGrayField class="sm:mx-auto">
        Name:
      </TextGrayField>
      <TextGrayField>{{ user?.name }}</TextGrayField>
      <TextGrayField class="sm:mx-auto">
        Email:
      </TextGrayField>
      <TextGrayField>{{ user?.email }}</TextGrayField>
      <TextGrayField class="sm:mx-auto">
        Phone:
      </TextGrayField>
      <TextGrayField>{{ formatPhoneForDisplay(user?.phone) }}</TextGrayField>
    </div>
    <div v-if="isFamily">
      <div
        class="text-white w-full m-0 rounded-md bg-primary-500 py-2.5 text-center font-poppins text-lg font-semibold"
      >
        Advocate
      </div>
      <div
        v-if="advocate"
        class="flex flex-col justify-start gap-6 sm:grid sm:gap-10 sm:grid-cols-2 sm:my-12"
      >
        <template v-if="advocateName">
          <TextGrayField class="sm:mx-auto">
            Name:
          </TextGrayField>
          <TextGrayField>{{ advocateName }}</TextGrayField>
        </template>
        <template v-if="advocateEmail">
          <TextGrayField class="sm:mx-auto">
            Email:
          </TextGrayField>
          <TextGrayField>{{ advocateEmail }}</TextGrayField>
        </template>
        <template v-if="advocatePhone">
          <TextGrayField class="sm:mx-auto">
            Number:
          </TextGrayField>
          <TextGrayField>{{ advocatePhone }}</TextGrayField>
        </template>
      </div>
      <div
        v-else-if="familyStatus !== 'pending'"
        class="my-12"
      >
        <TextGrayField>No advocate is currently assigned.</TextGrayField>
      </div>
    </div>
  </div>
  <LinkButton
    v-if="isAdmin || isAdvocate"
    class="sm:my-2 transition duration-300 bg-secondary-500 hover:bg-green-600"
    :to="`/EditUser/${user?.id}`"
  >
    Edit Profile
  </LinkButton>
</template>

