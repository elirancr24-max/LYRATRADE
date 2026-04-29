/**
 * Minimal Supabase database type definitions for Phase 1+2.
 * Full generated types will replace this in production after running:
 *   npx supabase gen types typescript --project-id <id> > src/types/supabase.ts
 */

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string
          name: string | null
          timezone: string
          preferred_currency: string
          trading_experience: 'beginner' | 'intermediate' | 'advanced'
          onboarding_completed_at: string | null
        }
        Insert: {
          id: string
          name?: string | null
          timezone?: string
          preferred_currency?: string
          trading_experience?: 'beginner' | 'intermediate' | 'advanced'
          onboarding_completed_at?: string | null
        }
        Update: {
          name?: string | null
          timezone?: string
          preferred_currency?: string
          trading_experience?: 'beginner' | 'intermediate' | 'advanced'
          onboarding_completed_at?: string | null
        }
        Relationships: []
      }
      billing: {
        Row: {
          user_id: string
          stripe_customer_id: string | null
          plan: 'free' | 'pro' | 'enterprise'
          trial_ends_at: string | null
          subscription_status: 'active' | 'past_due' | 'canceled' | 'trialing'
          messages_used_today: number
          messages_reset_at: string
          updated_at: string
        }
        Insert: {
          user_id: string
          stripe_customer_id?: string | null
          plan?: 'free' | 'pro' | 'enterprise'
          subscription_status?: 'active' | 'past_due' | 'canceled' | 'trialing'
          trial_ends_at?: string | null
          updated_at?: string
        }
        Update: {
          stripe_customer_id?: string | null
          plan?: 'free' | 'pro' | 'enterprise'
          subscription_status?: 'active' | 'past_due' | 'canceled' | 'trialing'
          trial_ends_at?: string | null
          messages_used_today?: number
          messages_reset_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      sessions: {
        Row: {
          id: string
          user_id: string
          entries: unknown[]
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          user_id: string
          entries?: unknown[]
        }
        Update: {
          entries?: unknown[]
          updated_at?: string
        }
        Relationships: []
      }
      events_log: {
        Row: {
          seq: number
          user_id: string | null
          ts: number
          type: string
          payload: unknown
          caused_by: number | null
        }
        Insert: {
          user_id?: string | null
          ts: number
          type: string
          payload: unknown
          caused_by?: number | null
        }
        Update: Record<string, never>
        Relationships: []
      }
      user_configs: {
        Row: {
          user_id: string
          section: string
          data: unknown
          updated_at: string
        }
        Insert: {
          user_id: string
          section: string
          data: unknown
        }
        Update: {
          data?: unknown
          updated_at?: string
        }
        Relationships: []
      }
      brain_states: {
        Row: {
          user_id: string
          frontal_lobe: string
          persona: string
          heartbeat_instructions: string
          brain_export: unknown | null
          updated_at: string
        }
        Insert: {
          user_id: string
          frontal_lobe?: string
          persona?: string
          heartbeat_instructions?: string
          brain_export?: unknown | null
        }
        Update: {
          frontal_lobe?: string
          persona?: string
          heartbeat_instructions?: string
          brain_export?: unknown | null
          updated_at?: string
        }
        Relationships: []
      }
      cron_jobs: {
        Row: {
          id: string
          user_id: string
          definition: unknown
          created_at: string
        }
        Insert: {
          id: string
          user_id: string
          definition: unknown
        }
        Update: {
          definition?: unknown
        }
        Relationships: []
      }
      push_tokens: {
        Row: {
          user_id: string
          device_id: string
          fcm_token: string
          created_at: string
        }
        Insert: {
          user_id: string
          device_id: string
          fcm_token: string
        }
        Update: {
          fcm_token?: string
        }
        Relationships: []
      }
      referrals: {
        Row: { referrer_id: string; referred_id: string; created_at: string; rewarded: boolean }
        Insert: { referrer_id: string; referred_id: string; rewarded?: boolean }
        Update: { rewarded?: boolean }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}

