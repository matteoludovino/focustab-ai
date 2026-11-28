import { createTransport } from "nodemailer"

export interface Email {
  to: string
  subject: string
  text: string
}

export interface Mailer {
  send(email: Email): Promise<void>
}

/** Sends through an SMTP server (Mailpit locally, the provider in production). */
export function smtpMailer(smtpUrl: string, from: string): Mailer {
  const transport = createTransport(smtpUrl)
  return {
    async send(email) {
      await transport.sendMail({ from, ...email })
    }
  }
}

/** Keeps what would be sent (tests read it). */
export class MemoryMailer implements Mailer {
  readonly sent: Email[] = []
  async send(email: Email): Promise<void> {
    this.sent.push(email)
  }
}
