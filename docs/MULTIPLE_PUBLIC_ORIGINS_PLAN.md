# Support multiple public origins

## Context

The app is one deployment per environment (prod `https://carsons-village.npts.tech`, stage `https://carsons-village-stage.npts.tech`) and assumes one browser origin: `BETTER_AUTH_URL`. That origin is the Better Auth base URL, the invite/login email link origin, and the Stripe Checkout and Stripe Connect return origin.

Add extra browser origins for the same deployment. Each extra origin is an exact `http(s)` origin (scheme, host, optional port). Sessions stay on the host that set the cookie. Email links stay on the canonical origin. Do not add page slugs, wildcard origins, or shared cookies across hosts.

## Approach

### 1. Parse canonical and extra origins in one place

Add `shared/utils/publicOrigins.ts`. No Nuxt, h3, or `useRuntimeConfig` imports. Read only `process.env.BETTER_AUTH_URL` and `process.env.BETTER_AUTH_TRUSTED_ORIGINS`.

```ts
export type PublicOrigins = {
  canonical: string
  trusted: string[]
}

export function loadPublicOrigins(): PublicOrigins
export function allowedOrigins(loaded: PublicOrigins): string[]
export function allowedHosts(loaded: PublicOrigins): string[]
export function originForRedirect(loaded: PublicOrigins, requestOrigin: string): string
```

`loadPublicOrigins`:

- Trim `BETTER_AUTH_URL` and strip trailing `/`. Empty or unset yields `canonical: ''`. Do not throw for empty.
- Non-empty canonical must parse with `new URL`. Protocol must be `http:` or `https:`. If parse fails or the protocol is anything else, throw `Error('Email base must be an http(s) URL')`. That string is the current `emailPublicOrigin` error. Keep it.
- If `username` or `password` is set, throw `Error('BETTER_AUTH_URL must not include credentials')`.
- If `hostname` includes `*`, throw `Error('BETTER_AUTH_URL must not use a wildcard host')`.
- Store `parsed.origin` only. A path, query, or hash is ignored, matching `emailPublicOrigin` today (`https://pages.example.org/ignored` becomes `https://pages.example.org`).
- `BETTER_AUTH_TRUSTED_ORIGINS` unset or blank yields `trusted: []`.
- Otherwise split on `,`, trim each entry, and drop empty entries. A space after a comma is valid.
- If `trusted` is non-empty and `canonical` is `''`, throw `Error('BETTER_AUTH_URL is required when BETTER_AUTH_TRUSTED_ORIGINS is set')`.
- Validate each trusted entry the same way as canonical, but throw `Error('BETTER_AUTH_TRUSTED_ORIGINS entry "<raw>" must be an http(s) origin')` for a bad URL, bad protocol, credentials, or a `*` in the hostname. `<raw>` is the trimmed entry.
- Dedupe trusted origins against each other and against canonical. Comparison is the `origin` string from `new URL` (host is lowercased by the URL parser). Order is the order they appear in the env var.

`allowedOrigins`: if `canonical` is non-empty, `[canonical, ...trusted]`. If empty, `[]`.

`allowedHosts`: for each allowed origin, `hostname` when `port` is empty, otherwise `` `${hostname}:${port}` ``. `http://localhost:3000` yields `localhost:3000`. Default ports are omitted by `new URL`. Preserve order, dedupe.

`originForRedirect`:

- If `canonical` is `''`, return `''`. Callers keep today's empty-prefix behavior.
- If `requestOrigin` is in `allowedOrigins`, return `requestOrigin`.
- Otherwise return `canonical`. Never return a host that is not on the allowlist. This is the open-redirect guard.

No IPv6 literals. If `hostname` includes `:`, throw `Error('IPv6 origins are not supported')` from `loadPublicOrigins` for that entry. A parsed IPv6 canonical uses this error, not the email error.

### 2. Email stays on the canonical origin

Replace the body of `emailPublicOrigin` in `server/utils/emails/emailPublicOrigin.ts` with a call to `loadPublicOrigins()`. If `canonical` is `''`, throw `Error('Email needs BETTER_AUTH_URL')`. Otherwise return `canonical`.

Do not change `sendInvite` or `sendLogin`. Do not pass the request host into email. Invite and login links, including `/CVLogo.png` and `/login`, stay on `BETTER_AUTH_URL`.

### 3. Better Auth trusts every configured host

In `server/utils/auth.ts`, call `loadPublicOrigins()` once at module scope (same moment `betterAuth()` already runs).

- When `canonical` is `''`, do not pass `baseURL`, `trustedOrigins`, or `advanced`. That is today's behavior when the build or a bare boot has no env. `pnpm build` in `Dockerfile` does not set these variables. Do not throw in that case.
- When `canonical` is non-empty, pass:

```ts
baseURL: {
  allowedHosts: allowedHosts(loaded),
  fallback: loaded.canonical,
  protocol: 'auto',
},
trustedOrigins: allowedOrigins(loaded),
advanced: { trustedProxyHeaders: true },
```

`protocol: 'auto'` is required so `http://localhost:3000` and `https://pages.carsonsvillage.org` share one config. Better Auth 1.6.26 (`getTrustedOrigins` in `node_modules/better-auth/dist/context/helpers.mjs`) then trusts both `http` and `https` for each allowed host. Do not set `advanced.crossSubDomainCookies`. A parent domain such as `.carsonsvillage.org` would send this app's session cookie to the WordPress site. Cookies stay host-only: a login on an alias does not log the user in on the canonical host.

Leave `app/utils/auth-client.ts` without `baseURL`. The client already uses the page origin.

`BETTER_AUTH_TRUSTED_ORIGINS` is also split by Better Auth itself with no trim. Passing `trustedOrigins` from `allowedOrigins` makes the trimmed list win. Do not add wildcard hosts. `*.trycloudflare.com` would trust every tunnel.

### 4. Stripe redirects return to the browser origin

Add `server/utils/requestPublicOrigin.ts`:

```ts
import { getRequestURL, type H3Event } from 'h3'
import { loadPublicOrigins, originForRedirect } from '#shared/utils/publicOrigins'

export function redirectOrigin(event: H3Event): string {
  const loaded = loadPublicOrigins()
  const requestOrigin = getRequestURL(event, {
    xForwardedHost: true,
    xForwardedProto: true,
  }).origin
  return originForRedirect(loaded, requestOrigin)
}
```

`getRequestURL` trusts `x-forwarded-proto` unless disabled. Pass `xForwardedHost: true` because the ALB can present an internal `Host`. The result is used only after `originForRedirect` allowlists it. Any other host, including a spoofed `x-forwarded-host`, falls back to canonical.

`server/api/stripe/create_session.post.ts`: delete the module-scope `betterAuthUrl`. Inside the handler, before `stripe.checkout.sessions.create`, set `const betterAuthUrl = redirectOrigin(event)`. Keep `success_url` and `cancel_url` strings as they are.

`server/api/stripe/create_account.get.ts`: delete the module-scope `betterAuthUrl`. At the start of the handler, `const betterAuthUrl = redirectOrigin(event)`. Both `createStripeConnectOnboardingLink` calls already take that string. Do not change `createStripeConnectOnboardingLink` in `server/utils/stripeConnectOnboarding.ts`.

`/api/complete_onboarding` redirects with `sendRedirect(event, '/')`, which stays on the host Stripe returned to. The Connect `return_url` must be the allowlisted request origin or the session cookie will not be sent and onboarding will 401.

Production `business_profile.url` is hardcoded to `https://pages.carsonsvillage.org/PageList/...`. That ignores stage and every alias. In the production branch only, replace it with `` `${canonical}/PageList/${user.familyId}?fetch=family` `` where `canonical` is `loadPublicOrigins().canonical`. Keep the existing comment on that line. If `canonical` is `''`, throw `createError({ statusCode: 500, statusMessage: 'BETTER_AUTH_URL is required' })` before `stripe.accounts.create`. Do not change `support_url`, `support_email`, or the dev-only `business_profile.url` of `https://test.carsonsvillage.org`.

Existing Stripe Connect accounts keep the URL already stored at Stripe. This code runs only for new production accounts.

### 5. Dev server accepts the configured hosts

In `nuxt.config.ts`, import `allowedHosts` and `loadPublicOrigins` from `./shared/utils/publicOrigins`. Build the Vite list as `['.trycloudflare.com', ...hostnames]`.

Hostnames are `allowedHosts(loadPublicOrigins())` with the port stripped (`localhost:3000` becomes `localhost`) and with `localhost` removed. Vite already allows `localhost`. Keep `.trycloudflare.com`. Dedupe. `loadPublicOrigins()` at config load must not throw when both env vars are unset.

Remove `runtimeConfig.BETTER_AUTH_URL`. After step 4 nothing reads it. Do not add a `NUXT_` variable. Better Auth, email, and Stripe all read `BETTER_AUTH_URL`.

### 6. Document the env contract in `.env.example`

Under the Better Auth block:

```
# Canonical public origin. Invite and login emails use this. No path.
BETTER_AUTH_URL=http://localhost:3000
# Optional extra browser origins for this same deployment, comma-separated.
# Spaces around commas are allowed. No wildcards. Cookies are not shared across origins.
# Example: https://alias.example.org,http://127.0.0.1:3000
BETTER_AUTH_TRUSTED_ORIGINS=
```

Do not change header/footer links to `https://carsonsvillage.org/...`. Those are the marketing site, not this app.

## Outside this repo

These are operator steps. No file in this repo can do them. Do them per environment. Never put a prod origin in the stage task, or a stage origin in the prod task.

1. **ECS task env** (task definition or the npts env store; `.github/workflows/deploy.yml` does not inject it). Set `BETTER_AUTH_URL` to that environment's canonical origin: prod `https://pages.carsonsvillage.org`, stage `https://pages-staged.carsonsvillage.org`. Set `BETTER_AUTH_TRUSTED_ORIGINS` to the extra origins for that environment only. Restart the service after the change. Do not set `NUXT_BETTER_AUTH_URL`.
2. **DNS.** Add records for each extra hostname to the same load balancer as the canonical host.
3. **ACM.** Add each extra hostname to the listener certificate (SAN or an extra cert on the listener).
4. **ALB.** Listener rules that match only the canonical `Host` must also forward the extra hosts, or the default action must already forward them. Port 80 must redirect to https for every public host, not only the canonical host. `protocol: 'auto'` trusts `http` on those hosts inside Better Auth; the redirect is what keeps http off the internet.
5. **S3 CORS.** `server/api/image_upload.post.ts` returns a presigned PUT, and the browser `fetch`es it. Bucket CORS `AllowedOrigins` must include every browser origin that will upload, plus the method `PUT` and the `Content-Type` header. Image `src` URLs are `https://s3.us-east-2.amazonaws.com/<bucket>/<key>`. `<img>` does not need CORS. Do not change the stored URL.
6. **Stripe webhooks.** Keep one endpoint per deployment: `https://<canonical host>/api/stripe/webhooks`. Do not add the alias hosts. Alias hosts hit the same server and would double-process `charge.succeeded`. Checkout `success_url` and Connect `return_url` are per API call. No Stripe dashboard allowlist change for those.
7. **Existing Connect accounts.** `business_profile.url` already saved on Stripe accounts stays `https://pages.carsonsvillage.org/PageList/<familyId>?fetch=family` until someone updates that account in Stripe or via `accounts.update`. New production accounts pick up the canonical origin from code.
8. **SES.** From address stays `NUXT_EMAIL_SOURCE_ADDRESS`. No new identity. Email links use the canonical origin only.
9. **Cloudflare quick tunnels.** Add that tunnel's exact `https` origin to `BETTER_AUTH_TRUSTED_ORIGINS` for the session. Do not allow `*.trycloudflare.com`. The hostname changes every run. Vite already allows `.trycloudflare.com` as a dev host.
10. **GitHub Actions and the image.** No workflow or `Dockerfile` change. The variables are runtime env, not build args.

## Critical files & anchors

- `server/utils/auth.ts` — `betterAuth({...})`. Only place that sets `baseURL` and `trustedOrigins`.
- `server/utils/emails/emailPublicOrigin.ts` — canonical origin for `sendInvite` and `sendLogin`.
- `server/api/stripe/create_session.post.ts` — module-scope `betterAuthUrl` used for `success_url` and `cancel_url`.
- `server/api/stripe/create_account.get.ts` — same helper for Connect links, and `business_profile.url` near the `pages.carsonsvillage.org` literal.
- `nuxt.config.ts` — `runtimeConfig.BETTER_AUTH_URL` and `vite.server.allowedHosts`.

## Verification

From `/home/beeso/work/Carson-s-Village`, with no extra services:

```bash
BETTER_AUTH_URL='https://pages.example.org/ignored' \
BETTER_AUTH_TRUSTED_ORIGINS='https://alias.example.org, http://localhost:3000' \
pnpm exec tsx -e '
import { loadPublicOrigins, allowedOrigins, allowedHosts, originForRedirect } from "./shared/utils/publicOrigins.ts"
const loaded = loadPublicOrigins()
const origins = allowedOrigins(loaded).join(",")
const hosts = allowedHosts(loaded).join(",")
if (loaded.canonical !== "https://pages.example.org") throw new Error("canonical " + loaded.canonical)
if (origins !== "https://pages.example.org,https://alias.example.org,http://localhost:3000") throw new Error("origins " + origins)
if (hosts !== "pages.example.org,alias.example.org,localhost:3000") throw new Error("hosts " + hosts)
if (originForRedirect(loaded, "https://alias.example.org") !== "https://alias.example.org") throw new Error("alias")
if (originForRedirect(loaded, "https://evil.example") !== "https://pages.example.org") throw new Error("fallback")
if (originForRedirect(loaded, "http://alias.example.org") !== "https://pages.example.org") throw new Error("scheme")
console.log("ok")
'
```

Expected stdout: `ok`.

```bash
BETTER_AUTH_URL='https://pages.example.org' \
BETTER_AUTH_TRUSTED_ORIGINS='https://*.example.org' \
pnpm exec tsx -e '
import { loadPublicOrigins } from "./shared/utils/publicOrigins.ts"
loadPublicOrigins()
'
```

Expected non-zero exit and stderr containing `BETTER_AUTH_TRUSTED_ORIGINS entry "https://*.example.org" must be an http(s) origin`.

```bash
env -u BETTER_AUTH_URL -u BETTER_AUTH_TRUSTED_ORIGINS \
pnpm exec tsx -e '
import { emailPublicOrigin } from "./server/utils/emails/emailPublicOrigin.ts"
try { emailPublicOrigin() } catch (e) {
  if (e.message !== "Email needs BETTER_AUTH_URL") throw e
  console.log("ok")
}
'
```

Expected stdout: `ok`.

Then:

```bash
pnpm exec eslint \
  shared/utils/publicOrigins.ts \
  server/utils/requestPublicOrigin.ts \
  server/utils/auth.ts \
  server/utils/emails/emailPublicOrigin.ts \
  server/api/stripe/create_session.post.ts \
  server/api/stripe/create_account.get.ts \
  nuxt.config.ts
```

Expected exit 0.

No app test runner exists. Do not add one.

## Assumptions & contingencies

- Extra URLs are more browser origins for the same process, not a second deployment and not vanity page paths. The env list is the host list. Do not hardcode `pages.carsonsvillage.org` except where this plan names it.
- If `pnpm build` evaluates `server/utils/auth.ts` and throws while both env vars are unset, the guard in step 3 was skipped. Restore it: throw only for an invalid canonical or for trusted origins without a canonical. An unset canonical must leave `baseURL` undefined.
- If a live task has `NUXT_BETTER_AUTH_URL` and does not have `BETTER_AUTH_URL`, copy the value to `BETTER_AUTH_URL` before removing `runtimeConfig.BETTER_AUTH_URL`. Better Auth already ignores the `NUXT_` name. Confirm the task env, then remove the runtime key.
