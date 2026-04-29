/**
 * Typed environment configuration ג€” single source of truth for process.env.
 *
 * All phases of the SaaS build import from here, never from process.env directly.
 * Validated once at startup; fail-fast if required vars are missing.
 */

import { z } from 'zod'

const schema = z.object({
  STORAGE_BACKEND: z.enum(['file', 'supabase']).default('file'),

  // Supabase ג€” required when STORAGE_BACKEND=supabase
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_ANON_KEY: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPABASE_JWT_SECRET: z.string().optional(),

  // Stripe ג€” required when billing is enabled (Phase 3)
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_PRICE_PRO: z.string().optional(),
  STRIPE_PRICE_ENTERPRISE: z.string().optional(),

  // Resend email ג€” required for email drip campaign (Phase 3)
  RESEND_API_KEY: z.string().optional(),

  // Firebase Cloud Messaging ג€” required for push notifications (Phase 4)
  FIREBASE_SERVICE_ACCOUNT_JSON: z.string().optional(),
})

function load() {
  const result = schema.safeParse(process.env)
  if (!result.success) {
    const issues = result.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n')
    throw new Error(`Invalid environment configuration:\n${issues}`)
  }

  const env = result.data

  // Fail fast if supabase mode is requested but vars are missing
  if (env.STORAGE_BACKEND === 'supabase') {
    const missing: string[] = []
    if (!env.SUPABASE_URL) missing.push('SUPABASE_URL')
    if (!env.SUPABASE_ANON_KEY) missing.push('SUPABASE_ANON_KEY')
    if (!env.SUPABASE_SERVICE_ROLE_KEY) missing.push('SUPABASE_SERVICE_ROLE_KEY')
    if (!env.SUPABASE_JWT_SECRET) missing.push('SUPABASE_JWT_SECRET')
    if (missing.length > 0) {
      throw new Error(
        `STORAGE_BACKEND=supabase requires these environment variables:\n${missing.map((v) => `  ${v}`).join('\n')}`,
      )
    }
  }

  return env
}

export const env = load()
export type Env = typeof env

