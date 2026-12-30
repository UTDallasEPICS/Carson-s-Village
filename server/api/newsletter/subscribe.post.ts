import { isEmail } from 'class-validator'
import {
  ConstantContactNotConnectedError,
  subscribeContact,
} from '#server/utils/constantContact'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)

  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  const firstName = typeof body?.firstName === 'string' ? body.firstName.trim() : ''
  const lastName = typeof body?.lastName === 'string' ? body.lastName.trim() : ''
  const consent = body?.consent === true

  if (!email || !isEmail(email)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'A valid email address is required',
    })
  }

  if (!consent) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Consent is required to subscribe',
    })
  }

  try {
    await subscribeContact({
      email,
      firstName: firstName || undefined,
      lastName: lastName || undefined,
    })
  } catch (error) {
    if (error instanceof ConstantContactNotConnectedError) {
      throw createError({
        statusCode: 503,
        statusMessage: 'Newsletter signup is temporarily unavailable',
      })
    }
    console.error('[newsletter/subscribe] upstream error', error)
    throw createError({
      statusCode: 502,
      statusMessage: 'Could not complete newsletter signup',
    })
  }

  return { ok: true }
})