import { Injectable, Logger } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import { loadConfig } from '../common/config';

export interface Mail { to: string; subject: string; text: string }

/** Sends through SMTP_URL. Without one, which production refuses, messages are printed to the console. */
@Injectable()
export class MailService {
  private readonly log = new Logger('Mail');
  private readonly config = loadConfig();
  private readonly transport = this.config.smtpUrl ? createTransport(this.config.smtpUrl) : null;

  async send(mail: Mail): Promise<void> {
    if (!this.transport) {
      this.log.log(`\nTo: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n`);
      return;
    }
    await this.transport.sendMail({ from: this.config.mailFrom, ...mail });
  }
}
