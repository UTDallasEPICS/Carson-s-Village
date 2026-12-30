<script lang="ts" setup>
import type { Page, PageDonation, User } from '@/types.d.ts'
import { authClient } from '~/utils/auth-client';
import { TEXT_LIMITS } from '#shared/utils/textLimits'
import { isEmail } from 'class-validator'

const { data } = await authClient.useSession(useFetch);
const user = computed(() => data.value?.user || null)

const props = defineProps({
    pageCuid: {
        type: String,
        default: ""
    }, 
    familyCuid: {
        type: String,
        default: ""
    }
})


const feeRecovery = ref(false)
const anonymous = ref(false)
const displayAmount = ref(5)

const donationData = ref<PageDonation>({
    amount: 500,
    pageCuid: props.pageCuid,
    familyCuid: props.familyCuid,
    donorFirstName: "",
    donorLastName: "",
    donorEmail: user.value?.email ?? "",
    comments: "",
    donationDate: null,
    Page: ref<Page[]>([]).value[0],
    isAnonymous: false
});

const hasValidEmail = computed(() => isEmail((donationData.value.donorEmail ?? '').trim().toLowerCase()))
// Remember the donor's choice while the email is invalid
const newsletterOptIn = ref(true)
const subscribeToNewsletter = computed({
  get: () => hasValidEmail.value && newsletterOptIn.value,
  set: (value: boolean) => { newsletterOptIn.value = value },
})

// convert displayAmount in dollars to real amount in cents (done for integration with stripe)
watch(
  displayAmount,
  (amount) => {
    donationData.value.amount = amount ? amount * 100 : 0;
  }
);

const create_checkout_session = async () => {
    if(feeRecovery.value) {
      // Calculate stripe fee and add to amount
      donationData.value.amount += Math.ceil((donationData.value.amount * 0.029 + 30) / 0.971);
    } 
    // Create stripe checkout and redirect user to checkout
    const sessionUrl = await $fetch('/api/stripe/create_session', {
        method: 'POST',
        body: {
          ...donationData.value, 
          isAnonymous: anonymous.value,
          subscribeToNewsletter: subscribeToNewsletter.value,

        }
    });
    await navigateTo(sessionUrl as string,  { external: true } )
};
</script>

<template>
  <form>
    <div class="pt-1 sm:py-2">
      <CVInput
        id="first_name"
        v-model="donationData.donorFirstName"
        name="first_name"
        type="text"
        placeholder="First Name*"
        required="required"
      />
    </div>
    <div class="pt-1 sm:py-2">
      <CVInput
        id="last_name"
        v-model="donationData.donorLastName"
        name="last_name"
        type="text"
        placeholder="Last Name*"
        required="required"
      />
    </div>
    <div class="pt-1 sm:py-2">
      <CVInput
        id="email"
        v-model="donationData.donorEmail"
        name="email"
        type="email"
        placeholder="Email"
      />
    </div>
    <div class="pt-4 flex">
      <input
        id="anonymous"
        v-model="anonymous"
        type="checkbox"
        class="sm:ml-1"
        name="anonymous"
      >
      <label
        for="anonymous"
        class="sm:mt-0 tracking-[0.35px] mt-4 ml-4 text-md"
      >  Make this an anonymous donation</label>
    </div>
    <div class="pt-4 flex sm:py-2">
      <CVTextArea
        id="comments"
        v-model="donationData.comments"
        :maxlength="TEXT_LIMITS.donation.comments"
        name="comments"
        rows="3"
        placeholder="Comments"
      />
    </div>
    <div class="pt-4 sm:py-2">
      <label
        for="donation_amount"
        class="mb-1 block text-sm font-semibold tracking-[0.35px] text-[#646464]"
      >
        Donation Amount
      </label>
      <div class="flex items-center overflow-hidden rounded-md border border-[#c4c4c4] bg-gray-light">
        <span class="px-3 text-lg text-gray-700">$</span>
        <input
          id="donation_amount"
          v-model="displayAmount"
          class="w-full border-0 bg-transparent p-2 outline-none"
          name="donation_amount"
          type="number"
          min="0.00"
          step="0.01"
          required
        >
      </div>
    </div>
    <img
      v-if="displayAmount < 5"
      src="/tooLowDonations.png"
      class="h-[115px] w-[600px] max-w-full"
    >
    <div class="pt-4 sm:py-2">
      <input
        id="fee_recovery"
        v-model="feeRecovery"
        type="checkbox"
        class="sm:ml-1"
      >
      <label
        for="fee_recovery"
        class="sm:mt-0 tracking-[0.35px] mt-4 ml-4 text-md"
      > I'd like to help cover the transaction fees of ${{ (0.029 * displayAmount + 0.30).toFixed(2) }} for my donation. </label>
    </div>
    <div
      class="pt-4 sm:py-2"
      :class="{ 'opacity-50': !hasValidEmail }"
    >
      <input
        id="subscribe_to_newsletter"
        v-model="subscribeToNewsletter"
        type="checkbox"
        :disabled="!hasValidEmail"
        class="sm:ml-1"
        name="subscribe_to_newsletter"
      >
      <label
        for="subscribe_to_newsletter"
        class="sm:mt-0 tracking-[0.35px] mt-4 ml-4 text-md"
      >I'd like to receive email updates from Carson's Village.</label>
    </div>
    <div class="pt-6 flex items-center justify-center">
      <ActionButton
        text="DONATE NOW"
        :disabled="displayAmount < 5"
        class="mx-auto text-md transition duration-300 bg-secondary-500 hover:bg-green-600"
        :class="{'cursor-not-allowed': displayAmount < 5 }"
        @click="create_checkout_session"
      />
    </div>
  </form>
</template>

<style scoped></style>
