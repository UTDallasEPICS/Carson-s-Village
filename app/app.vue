<template>
  <CVHeader/>
  <div
    class="flex items-stretch"
    :class="layoutLoggedIn ? 'min-h-[calc(100vh-100px)]' : 'ml-4 mr-2'"
  >
    <ClientOnly>
      <VerticalNav v-if="session" />
    </ClientOnly>
    <div
      class="flex min-w-0 flex-col gap-5 grow"
      :class="layoutLoggedIn ? 'mr-2' : ''"
    >
      <UApp>
        <NuxtPage />
      </UApp>
    </div>
  </div>
  <CVFooter />

  <div class="fixed bottom-4 right-4 z-50 flex w-[min(24rem,calc(100vw-2rem))] max-w-sm flex-col gap-3">
    <div
      v-if="requireOnboarding && stripeOnboardingUrl && showStripeToast"
      class="rounded-lg border border-red-400/50 bg-red-50 px-4 py-3 text-gray-dark shadow-lg"
      role="status"
    >
      <div class="flex items-start justify-between gap-3">
        <div class="flex items-start gap-2">
          <ExclamationTriangleIcon class="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p class="font-poppins font-bold text-red-700">
              Stripe setup needed
            </p>
            <p class="mt-1 text-sm text-red-700">
              You need to set up Stripe.
              <a
                :href="stripeOnboardingUrl"
                class="underline font-bold"
              >Click here to continue</a>.
            </p>
          </div>
        </div>
        <button
          type="button"
          class="shrink-0 text-red-700 transition hover:text-orange-999 font-bold text-xl leading-none"
          aria-label="Dismiss"
          @click="showStripeToast = false"
        >
          ×
        </button>
      </div>
    </div>

    <div
      v-if="needsCcAuth && showCcToast"
      class="rounded-lg border border-red-400/50 bg-red-50 px-4 py-3 text-gray-dark shadow-lg"
      role="status"
    >
      <div class="flex items-start justify-between gap-3">
        <div class="flex items-start gap-2">
          <ExclamationTriangleIcon class="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p class="font-poppins font-bold text-red-700">
              Constant Contact setup needed
            </p>
            <p class="mt-1 text-sm text-red-700">
              You need to connect Constant Contact.
              <a
                href="/api/cc/auth"
                class="underline font-bold"
              >Click here to continue</a>.
            </p>
          </div>
        </div>
        <button
          type="button"
          class="shrink-0 text-red-700 transition hover:text-orange-999 font-bold text-xl leading-none"
          aria-label="Dismiss"
          @click="showCcToast = false"
        >
          ×
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { authClient } from '~/utils/auth-client'
import { ExclamationTriangleIcon } from '@heroicons/vue/24/outline'

const { data: session } = await authClient.useSession(useFetch)

// Session can differ SSR vs client; defer layout until mount to avoid hydration mismatch.
const isHydrated = ref(false)
onMounted(() => {
  isHydrated.value = true
})
const layoutLoggedIn = computed(() => isHydrated.value && !!session.value)

const requireOnboarding = ref(false)
const showStripeToast = ref(true)
const stripeOnboardingUrl = ref('')
const showCcToast = ref(true)

const isAdmin = computed(() => session.value?.user?.role === 'admin')

// fetch stripe and constant contacts status in parallel so that user action can be taken if necessary
const [
  { data: ccStatus, refresh: refreshCcStatus },
  { data: stripeOnboardingStatus, refresh: refreshStripeStatus, error: stripeOnboardingError },
] = await Promise.all([
  useFetch(
    () => '/api/cc/status',
    {
      method: 'GET',
      immediate: isAdmin.value,
    },
  ),
  useFetch(
    () => '/api/stripe/onboarding_status',
    {
      method: 'GET',
      immediate: !!session.value?.user?.familyId,
    },
  ),
])

// watcher ensures that on login, ConstantContact and Stripe statuses are refetched 
watch(() => session.value?.user, (user) => {
  if (!!user?.familyId) {
    refreshStripeStatus()
  }
  if (isAdmin.value) {
    refreshCcStatus()
  }
})

const needsCcAuth = computed(() => isAdmin.value && ccStatus.value?.needsAuth === true)

watchEffect(() => {
  requireOnboarding.value =
    !stripeOnboardingError.value && stripeOnboardingStatus.value?.needsOnboarding && stripeOnboardingUrl.value !== '/'
})

watch(requireOnboarding, async (needed) => {
  if (!needed) {
    stripeOnboardingUrl.value = ''
    return
  }
  try {
    const url = await $fetch<string>('/api/stripe/create_account')
    stripeOnboardingUrl.value = url && url !== '/' ? url : ''
  } catch (error) {
    console.error('Failed to fetch Stripe onboarding URL', error)
  }
}, { immediate: true })
</script>
