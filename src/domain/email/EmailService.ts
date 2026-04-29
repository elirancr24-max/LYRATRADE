import { Resend } from 'resend'
import { env } from '../../core/env.js'
import { renderDay1 } from './templates/day1.js'
import { renderDay7 } from './templates/day7.js'
import { renderDay13 } from './templates/day13.js'

export class EmailService {
  private resend: Resend | null

  constructor() {
    this.resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null
  }

  async send(to: string, subject: string, html: string): Promise<void> {
    if (!this.resend) {
      console.warn('[EmailService] RESEND_API_KEY not set ג€” skipping email to', to)
      return
    }
    try {
      await this.resend.emails.send({
        from: 'LyraTrade <noreply@lyratrade.com>',
        to,
        subject,
        html,
      })
    } catch (err) {
      console.error('[EmailService] Failed to send email:', err)
      // Do not rethrow ג€” email failures must never crash user requests
    }
  }

  async sendDrip(to: string, name: string | null, day: 1 | 7 | 13): Promise<void> {
    const { subject, html } = day === 1 ? renderDay1(name)
      : day === 7 ? renderDay7(name)
      : renderDay13(name)
    await this.send(to, subject, html)
  }
}

export const emailService = new EmailService()

