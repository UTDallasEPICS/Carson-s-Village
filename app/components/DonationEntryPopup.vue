<script lang="ts" setup>
import type { Page, PageDonation } from '@/types.d.ts'
import { XMarkIcon } from '@heroicons/vue/24/outline'

const props = defineProps({
    displayDonationPopup: {
        type: Boolean,
        default: false
    },
    pageCuid: {
        type: String,
        default: ""
    }, 
    userCuid: {
        type: String,
        default: ""
    }, 
    familyCuid: {
        type: String,
        default: ""
    },
    isActive: {
        type: Boolean,
        default: false
    },
    donation_goal_provided: {
        type: Boolean,
        default: false
    },
    donated_percentage:  {
        type: Number,
        default: 0.00
    },
    amount_raised: {
        type: Number,
        default: 0.00
    },
    donation_goal: {
        type: Number,
        default: 0.00
    }
})
defineEmits(['update:displayDonationPopup']);

const feeRecovery = ref(false)
const anonymous = ref(false)

// When popup is open stop background from scrolling
watch(() => props.displayDonationPopup, (isOpen) => {
  if (isOpen) {
    document.body.style.overflow = 'hidden';
  } else {
    document.body.style.overflow = '';
  }
});
</script>

<template>
  <div
    v-if="props.displayDonationPopup"
    class="flex z-50 items-center justify-center fixed inset-0 bg-black/70 p-4"
    @click.self="$emit('update:displayDonationPopup', false)"
  >
    <div class="relative m-0 w-full max-w-3xl place-content-center overflow-y-auto rounded-lg bg-white font-poppins shadow-lg max-h-[90vh] sm:py-3">
      <button
        type="button"
        class="absolute top-3 right-3 z-10 flex h-10 w-10 items-center justify-center rounded-full text-gray-600 hover:bg-gray-100 hover:text-gray-900"
        aria-label="Close"
        @click="$emit('update:displayDonationPopup', false)"
      >
        <XMarkIcon
          class="h-6 w-6"
          aria-hidden="true"
        />
      </button>
      <div
        v-if="props.donation_goal_provided"
        class="text-md text-center mx-4 my-3 sm:text-xl sm:my-6 tracking-[0.35px] font-semibold text-[#646464]"
      >
        {{ donationFormat(props.amount_raised) + " raised of " + donationFormat(props.donation_goal) + " goal" }}
      </div>
      <div class="py-4" />
      <div
        v-if="props.donation_goal_provided"
        class="progress-bar overflow-hidden mx-4 h-7 rounded-full bg-[#b5b5b5]"
      >
        <CVProgress
          :model-bar-width="donated_percentage"
          class="text-xl"
        >
          {{ donated_percentage + "%" }}
        </CVProgress>
      </div>
      <div class="p-3 rounded bg-gray-50">
        <h1 class="ml-4 pt-9 text-2xl text-gray-dark sm:text-3xl font-semibold tracking-[0.35px]">
          Donor Information
        </h1>
      </div>
      <DonationEntry
        v-if="isActive"
        :page-cuid="pageCuid"
        :family-cuid="familyCuid"
      />
      <img
        v-else
        src="/InActiveDonationForm.png"
      >
    </div>
  </div>
</template>
