export default defineNuxtRouteMiddleware(async (to, from) => {
  const { data: session } = await authClient.useSession(useFetch);
  const role = session.value?.user?.role

  if (role !== 'admin' && role !== 'advocate' && role !== 'family') {
    return navigateTo('/Search/?search=')
  }
})
