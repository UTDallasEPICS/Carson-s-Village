<script lang="ts" setup>
import type { Page, PageDonation } from '@/types.d.ts'
import { XMarkIcon } from '@heroicons/vue/24/outline'
import { HeartIcon } from '@heroicons/vue/24/solid'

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
    <div class="relative m-0 w-full max-w-3xl overflow-y-auto rounded-xl bg-white font-poppins shadow-xl max-h-[90vh]">
      <div class="flex items-start gap-4 border-b border-primary-200 bg-linear-to-r from-primary-200/60 to-primary-200/20 px-6 py-6 sm:px-10 sm:py-8">
        <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-secondary-500 shadow-sm sm:h-12 sm:w-12">
          <HeartIcon
            class="h-6 w-6"
            aria-hidden="true"
          />
        </div>
        <div class="min-w-0 flex-1 self-center">
          <h1 class="text-xl font-semibold tracking-[0.35px] text-primary-800 sm:text-2xl">
            Make a Donation
          </h1>
          <p
            v-if="isActive"
            class="mt-1 text-sm text-gray-600 sm:text-base"
          >
            Thank you for supporting this family.
          </p>
        </div>
        <button
          type="button"
          class="-mt-1 -mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-primary-800 transition hover:bg-white/80"
          aria-label="Close"
          @click="$emit('update:displayDonationPopup', false)"
        >
          <XMarkIcon
            class="h-6 w-6"
            aria-hidden="true"
          />
        </button>
      </div>
      <div class="p-6 sm:p-10">
        <div
          v-if="props.donation_goal_provided"
          class="mb-8"
        >
          <div class="text-md mb-3 text-center sm:text-xl tracking-[0.35px] font-semibold text-[#646464]">
            {{ donationFormat(props.amount_raised) + " raised of " + donationFormat(props.donation_goal) + " goal" }}
          </div>
          <div class="progress-bar overflow-hidden h-7 rounded-full bg-[#b5b5b5]">
            <CVProgress
              :model-bar-width="donated_percentage"
              class="text-xl"
            >
              {{ donated_percentage + "%" }}
            </CVProgress>
          </div>
        </div>
        <DonationEntry
          v-if="isActive"
          :page-cuid="pageCuid"
          :family-cuid="familyCuid"
        />
        <img
          v-else
          src="/InActiveDonationForm.png"
          class="mx-auto"
        >
      </div>
    </div>
  </div>
</template>
