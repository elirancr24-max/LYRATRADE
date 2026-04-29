/**
 * Billing routes ג€” Stripe Checkout, Customer Portal, status, and webhooks.
 *
 * /api/billing/* ג€” protected by requireAuth (standard JWT)
 * /api/billing/webhook ג€” NO auth middleware; uses Stripe signature verification
 *
 * In file mode: status returns a mock admin plan, all other routes return 503.
 */

import { Hono } from 'hono'
import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '../../../types/supabase.js'
import { env } from '../../../core/env.js'
import { getUsage, DAILY_QUOTA } from '../middleware/rate-limit.js'

// ==================== Helpers ====================

let _stripe: Stripe | null = null
function getStripe(): Stripe {
  if (!env.STRIPE_SECRET_KEY) throw new Error('STRIPE_SECRET_KEY not configured')
  if (!_stripe) _stripe = new Stripe(env.STRIPE_SECRET_KEY)
  return _stripe
}

function getSupabase() {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) throw new Error('Supabase not configured')
  return createClient<Database>(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY)
}

function notConfigured(c: { json: (body: unknown, status: number) => Response }) {
  return c.json({ error: 'Billing not configured' }, 503)
}

// ==================== Billing routes (authenticated) ====================

export function createBillingRoutes() {
  const app = new Hono()

  /** GET /status ג€” plan, quota, trial */
  app.get('/status', async (c) => {
    const auth = c.get('auth')
    const usage = getUsage(auth.userId, auth.role)

    if (env.STORAGE_BACKEND !== 'supabase') {
      return c.json({
        plan: 'admin',
        messagesUsed: usage.used,
        messagesLimit: DAILY_QUOTA.admin,
        subscriptionStatus: 'active',
        trialEndsAt: null,
      })
    }

    const supabase = getSupabase()
    const { data } = await supabase
      .from('billing')
      .select('plan, subscription_status, trial_ends_at')
      .eq('user_id', auth.userId)
      .single()

    return c.json({
      plan: data?.plan ?? 'free',
      messagesUsed: usage.used,
      messagesLimit: DAILY_QUOTA[auth.role] ?? DAILY_QUOTA.free,
      subscriptionStatus: data?.subscription_status ?? 'active',
      trialEndsAt: data?.trial_ends_at ?? null,
    })
  })

  /** POST /checkout ג€” create Stripe Checkout Session */
  app.post('/checkout', async (c) => {
    if (!env.STRIPE_SECRET_KEY) return notConfigured(c)

    const auth = c.get('auth')
    const body = await c.req.json<{ plan: 'pro' | 'enterprise' }>()
    const priceId = body.plan === 'enterprise' ? env.STRIPE_PRICE_ENTERPRISE : env.STRIPE_PRICE_PRO
    if (!priceId) return c.json({ error: `STRIPE_PRICE_${body.plan.toUpperCase()} not configured` }, 503)

    const stripe = getStripe()
    const supabase = getSupabase()

    // Get or create Stripe customer
    const { data: billing } = await supabase
      .from('billing').select('stripe_customer_id').eq('user_id', auth.userId).single()

    let customerId = billing?.stripe_customer_id ?? null
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: auth.email,
        metadata: { userId: auth.userId },
      })
      customerId = customer.id
      await supabase.from('billing').upsert(
        { user_id: auth.userId, stripe_customer_id: customerId, updated_at: new Date().toISOString() },
        { onConflict: 'user_id' },
      )
    }

    const origin = c.req.header('origin') ?? ''
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ['card'],
      line_items: [{ price: priceId, quantity: 1 }],
      mode: 'subscription',
      success_url: `${origin}/billing?success=1`,
      cancel_url: `${origin}/billing?canceled=1`,
      metadata: { userId: auth.userId, plan: body.plan },
    })

    return c.json({ url: session.url })
  })

  /** POST /portal ג€” Stripe Customer Portal for self-service plan management */
  app.post('/portal', async (c) => {
    if (!env.STRIPE_SECRET_KEY) return notConfigured(c)

    const auth = c.get('auth')
    const supabase = getSupabase()
    const { data } = await supabase
      .from('billing').select('stripe_customer_id').eq('user_id', auth.userId).single()

    if (!data?.stripe_customer_id) return c.json({ error: 'No active subscription found' }, 404)

    const session = await getStripe().billingPortal.sessions.create({
      customer: data.stripe_customer_id,
      return_url: `${c.req.header('origin') ?? ''}/billing`,
    })

    return c.json({ url: session.url })
  })

  return app
}

// ==================== Webhook handler (no auth, raw body) ====================

export function createBillingWebhookRoutes() {
  const app = new Hono()

  app.post('/', async (c) => {
    if (!env.STRIPE_WEBHOOK_SECRET || !env.STRIPE_SECRET_KEY) {
      return c.json({ error: 'Billing not configured' }, 503)
    }

    const sig = c.req.header('stripe-signature')
    if (!sig) return c.json({ error: 'Missing stripe-signature header' }, 400)

    const rawBody = await c.req.text()
    let event: Stripe.Event
    try {
      event = getStripe().webhooks.constructEvent(rawBody, sig, env.STRIPE_WEBHOOK_SECRET)
    } catch {
      return c.json({ error: 'Webhook signature verification failed' }, 400)
    }

    const supabase = getSupabase()

    const handleSubChange = async (sub: Stripe.Subscription) => {
      const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer.id
      const plan = (sub.metadata?.plan as 'pro' | 'enterprise' | undefined) ?? 'free'
      const activePlan = sub.status === 'active' || sub.status === 'trialing' ? plan : 'free'
      await supabase.from('billing')
        .update({
          plan: activePlan,
          subscription_status: sub.status as 'active' | 'past_due' | 'canceled' | 'trialing',
          trial_ends_at: sub.trial_end ? new Date(sub.trial_end * 1000).toISOString() : null,
          updated_at: new Date().toISOString(),
        })
        .eq('stripe_customer_id', customerId)
    }

    switch (event.type) {
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
        await handleSubChange(event.data.object as Stripe.Subscription)
        break
      case 'customer.subscription.deleted': {
        const sub = event.data.object as Stripe.Subscription
        const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer.id
        await supabase.from('billing')
          .update({ plan: 'free', subscription_status: 'canceled', updated_at: new Date().toISOString() })
          .eq('stripe_customer_id', customerId)
        break
      }
    }

    return c.json({ received: true })
  })

  return app
}

