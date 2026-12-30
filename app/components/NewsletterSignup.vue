<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    showNames?: boolean
    submitLabel?: string
  }>(),
  {
    showNames: true,
    submitLabel: 'Submit',
  },
)

const email = ref('')
const firstName = ref('')
const lastName = ref('')
const consent = ref(false)
const loading = ref(false)
const succeeded = ref(false)
const errorMessage = ref('')

async function onSubmit() {
  if (loading.value) {
    return
  }

  errorMessage.value = ''

  if (!consent.value) {
    errorMessage.value = 'Please confirm you want to receive emails from us.'
    return
  }

  loading.value = true
  try {
    await $fetch('/api/newsletter/subscribe', {
      method: 'POST',
      body: {
        email: email.value,
        firstName: props.showNames ? firstName.value : undefined,
        lastName: props.showNames ? lastName.value : undefined,
        consent: true,
      },
    })
    succeeded.value = true
  } catch (error: unknown) {
    const fetchError = error as { data?: { statusMessage?: string }; statusMessage?: string }
    errorMessage.value =
      fetchError?.data?.statusMessage
      || fetchError?.statusMessage
      || 'Something went wrong. Please try again.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="w-full">
    <div
      v-if="succeeded"
      class="text-xl text-black mt-4 text-center"
      role="status"
    >
      Thank you for signing up!
    </div>
    <CVForm
      v-else
      @submit="onSubmit"
    >
      <div
        v-if="showNames"
        class="flex justify-between w-[98%]"
      >
        <div class="col-md-8 mx-9 flex-1 mr-[10px]">
          <CVInput
            id="newsletter_first_name"
            v-model="firstName"
            placeholder="First Name"
            autocomplete="given-name"
          />
        </div>
        <div class="col-md-8 mx-9 flex-1 mr-[10px]">
          <CVInput
            id="newsletter_last_name"
            v-model="lastName"
            placeholder="Last Name"
            autocomplete="family-name"
          />
        </div>
      </div>
      <div
        class="col-md-8 mx-9"
        :class="{ 'mt-[10px]': showNames }"
      >
        <CVEmailInput
          id="newsletter_email"
          v-model="email"
          placeholder="Email*"
          required
          autocomplete="email"
        />
      </div>
      <div class="col-md-8 mx-9 mt-3 text-left text-sm text-black">
        <label class="inline-flex items-start gap-2 cursor-pointer">
          <input
            v-model="consent"
            type="checkbox"
            class="mt-1"
            required
          >
          <span>
            I agree to receive email updates from Carson's Village. I can unsubscribe at any time.
          </span>
        </label>
      </div>
      <p
        v-if="errorMessage"
        class="text-red-600 text-sm mt-2 mx-9"
        role="alert"
      >
        {{ errorMessage }}
      </p>
      <button
        class="type-button my-4 bg-orange-999 text-white px-4 py-2 rounded-full w-32 grow-0 transition duration-300 hover:bg-green-600 disabled:opacity-60 disabled:cursor-not-allowed"
        type="submit"
        :disabled="loading"
        :aria-busy="loading"
      >
        {{ loading ? 'Submitting…' : submitLabel }}
      </button>
    </CVForm>
  </div>
</template>
