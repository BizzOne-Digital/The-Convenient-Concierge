import 'server-only'
import nodemailer from 'nodemailer'

const REQUIRED = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASSWORD', 'SMTP_FROM', 'BOOKING_NOTIFICATION_EMAIL'] as const

/**
 * Server log lines for email delivery, visible in the terminal locally and in Vercel → Logs in production.
 * Logs status only: never customer details, passwords or full addresses.
 */
const log = (msg: string) => console.log(`[mail] ${new Date().toISOString()} ${msg}`)
const mask = (addr = '') => addr.replace(/^(.).*(@.*)$/, '$1***$2')

/** Optional notification. Never throws and never logs customer details. */
export async function notifyNewInquiry(summary: {
  serviceLabel: string
  name: string
  email: string
  phone: string
  description: string
  details?: [string, string][]
}) {
  const missing = REQUIRED.filter((k) => !process.env[k])
  if (missing.length) return log(`SKIPPED: email not configured (missing ${missing.join(', ')}). Request was still saved.`)

  const port = Number(process.env.SMTP_PORT ?? 587)
  const to = process.env.BOOKING_NOTIFICATION_EMAIL!
  log(`SENDING ${summary.serviceLabel} notification via ${process.env.SMTP_HOST}:${port} to ${mask(to)}`)
  try {
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
    })
    const info = await transport.sendMail({
      from: process.env.SMTP_FROM,
      to,
      replyTo: summary.email,
      subject: `New ${summary.serviceLabel} request: ${summary.name}`,
      text: [
        `Service: ${summary.serviceLabel}`,
        `Name: ${summary.name}`,
        `Email: ${summary.email}`,
        `Phone: ${summary.phone || 'n/a'}`,
        ...(summary.details ?? []).filter(([, v]) => v).map(([k, v]) => (v.includes('\n') ? `\n${k}:\n${v}\n` : `${k}: ${v}`)),
        '',
        summary.description,
        '',
        'View and manage this request in the admin portal.',
      ].join('\n'),
    })
    // "accepted" means the SMTP server took the message for delivery; it can still land in spam.
    const ok = info.accepted.length > 0 && info.rejected.length === 0
    log(
      `${ok ? 'SENT' : 'REJECTED'}: accepted=${info.accepted.length} rejected=${info.rejected.length} messageId=${info.messageId} server="${info.response}"`,
    )
  } catch (err) {
    const e = err as Error & { code?: string; responseCode?: number; command?: string }
    // Common codes: EAUTH = wrong username/password, ECONNECTION/ETIMEDOUT = wrong host/port or blocked, EENVELOPE = bad from/to address.
    console.error(`[mail] ${new Date().toISOString()} FAILED: code=${e.code ?? 'n/a'} smtp=${e.responseCode ?? 'n/a'} command=${e.command ?? 'n/a'} ${e.message}`)
  }
}
