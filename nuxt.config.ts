import vue from '@vitejs/plugin-vue'
import { allowedHosts, loadPublicOrigins } from './shared/utils/publicOrigins'

function viteAllowedHostnames(): string[] {
  const hosts = allowedHosts(loadPublicOrigins())
  const seen = new Set<string>()
  const names: string[] = []
  for (const host of hosts) {
    const name = host.includes(':') ? host.slice(0, host.lastIndexOf(':')) : host
    if (name === 'localhost') continue
    if (!seen.has(name)) {
      seen.add(name)
      names.push(name)
    }
  }
  return names
}

export default defineNuxtConfig({
  devtools: { enabled: true },

  css: ["~/assets/css/main.css"],

  runtimeConfig: {
    ISSUER: '',
    STRIPE_SECRET: '',
    STRIPE_WEBHOOK_SECRET: '',
    AWS_S3_BUCKET_NAME: '',
    EMAIL_SOURCE_ADDRESS: '',
    BETTER_AUTH_URL: '',
    ccClientId: '',
    ccClientSecret: '',
    ccRedirectUri: '',
    ccListId: '',
  },

  build: {
    transpile: ['@vuepic/vue-datepicker']
  },

  modules: [
      '@nuxt/ui',
      '@nuxt/eslint'
  ],

  ui: {colorMode: false},

  // Need this so that server reads vue template emails
  nitro: {
    rollupConfig: {
      plugins: [vue()]
    },
  },

  vite: {
    resolve: {
      dedupe:["vue"]
    },
    server: {
      allowedHosts: [...viteAllowedHostnames()],
    },
  },
})
