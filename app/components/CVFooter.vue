<script lang="ts" setup>
</script>

<template>
  <div class="relative w-full">
    <img src="/footer.png">
    <div class="absolute w-full text-center ml-auto mr-auto left-0 right-0 top-[20%]">
      <NewsletterSignup />
    </div>
    <LinkButton
      class="absolute bottom-4 mx-auto text-md transition duration-300 bg-secondary-500 hover:bg-green-600 left-1/2 -translate-x-1/2 text-white"
      to="https://carsonsvillage.org/contact-us/"
    >
      Contact Us
    </LinkButton>
  </div>
  <div class="bg-black flex text-[gray] font-bold justify-center items-center h-[100px]">
    <label>
      COPYRIGHT {{ (new Date()).toLocaleDateString('en', { year: 'numeric' }) }} CARSON'S VILLAGE |&nbsp;
      <NuxtLink
        class="duration:200 hover:font-extrabold hover:underline"
        to="https://carsonsvillage.org/privacy-policy/"
      >
        PRIVACY POLICY
      </NuxtLink>
    </label>
  </div>
</template>
