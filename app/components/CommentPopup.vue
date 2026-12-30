<script lang="ts" setup>
import type { Page, PageDonation } from '@/types.d.ts'

const emit = defineEmits(["ExitComment"])
const props = defineProps({
    comment: {
        type: String,
        default: ""
    }, 
})

const exitCommentPoppup = () => {
    emit("ExitComment")
}
</script>

<template>
  <div class="w-full min-w-0 font-poppins sm:py-3">
    <div class="relative">
      <div class="absolute top-2.5 right-2.5">
        <button
          class="flex items-center justify-center text-center leading-loose text-black/70 font-light text-2xl absolute top-0 left-0 w-15 h-15 rounded-full pb-1"
          @click="exitCommentPoppup"
        >
          x
        </button>
      </div>
    </div>
    <div class="pb-8" />
    <div class="my-3 w-full min-w-0 break-words whitespace-pre-wrap text-left text-base font-semibold tracking-[0.35px] text-[#646464] sm:my-6 sm:text-lg">
      {{ comment }}
    </div>
  </div>
</template>

<style scoped></style>
