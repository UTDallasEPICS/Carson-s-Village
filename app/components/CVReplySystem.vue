<script lang="ts" setup>
import type {Reply} from '@/types.d.ts'
import { TEXT_LIMITS } from '#shared/utils/textLimits'

const emit = defineEmits(["displayReply"]);

const props = defineProps<{
    pageCuid: string
    familyCuid: string
    replies: Reply[]
    isActive: boolean
}>()

const replyData = ref<Partial<Reply>>({
    name: "",
    reply:"",
    date: undefined,
    pageCuid: props.pageCuid,
    familyCuid: props.familyCuid,
})

const clearSuccessMessage = () => {
    replyData.value.date = undefined
    successMessage.value = '';
    replyData.value.name = ""; // Clear name field
    replyData.value.reply = ""; // Clear reply field
}

const successMessage = ref("");
const errorMessage = ref("");
const submitComment = async () => {
  try {
    const response = await $fetch('/api/reply', {
      method: 'POST',
      body: {
        ...replyData.value,
      },
    });
    
    if (response) {
      replyData.value.pageCuid = props.pageCuid;
      replyData.value.familyCuid = props.familyCuid;
      replyData.value.date = response.date
      emit('displayReply', {...replyData.value });
      
      successMessage.value = "Comment submitted successfully"
      setTimeout(clearSuccessMessage, 800);
    } else {
      console.error("Failed to submit comment:", err)
      errorMessage.value = "Couldn't submit comment"

      setTimeout(() => {errorMessage.value = ""}, 2000)
    } 
  } catch (err) {
    console.error("Failed to submit comment:", err)
    errorMessage.value = "Couldn't submit comment"

    setTimeout(() => {errorMessage.value = ""}, 2000)
  }
};

</script>

<template>
  <div
    v-if="isActive"
    class="flex w-full flex-col items-center px-4 sm:py-2"
  >
    <h2 class="text-center mt-4 mb-6 font-bold">
      Leave a Message
    </h2>
    <div class="flex w-full max-w-2xl justify-center">
      <CVTextArea
        id="reply"
        v-model="replyData.reply"
        :maxlength="TEXT_LIMITS.reply.reply"
        name="reply"
        placeholder="Replies"
        class="font-normal h-40 w-full"
      />
    </div>
    <div class="field-row mt-4 flex w-full max-w-2xl justify-center">
      <CVInput
        id="name"
        v-model="replyData.name"
        name="name"
        placeholder="Name"
        class="font-normal w-full"
      />
    </div>
    <div class="ml-4 pt-6 pr-5 flex items-center justify-center mt-6">
      <ActionButton
        text="Submit"
        class="mx-auto text-md transition duration-300 bg-secondary-500 hover:bg-green-600"
        @click="submitComment"
      />
    </div>
    <div
      v-if="successMessage && !errorMessage"
      class="mt-4 text-green-500"
    >
      {{ successMessage }}
    </div>
    <div
      v-if="errorMessage && !successMessage"
      class="mt-4 text-red-500"
    >
      {{ errorMessage }}
    </div>
  </div>
  <div
    v-else
    class="text-center text-gray-500 mt-4 py-6"
  >
    This page is archived. New comments are disabled.
  </div>
</template>

<style scoped></style>
  
