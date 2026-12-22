import { Email } from '../../domain/models/Email.ts';
import type { EmailingAttempt } from '../../domain/models/EmailingAttempt.ts';
import { type Mailer, mailer as mailerService } from '../services/mailer.ts';
import { sendEmailJobRepository } from './jobs/send-email.job-repository.ts';

/**
 * Send an email synchronously
 */
export async function sendEmail(
  email: Email,
  dependencies: { mailerService: Pick<Mailer, 'sendEmail'> } = { mailerService },
): Promise<EmailingAttempt> {
  if (!email || !(email instanceof Email)) {
    throw new Error('An instance of Email is required.');
  }

  return dependencies.mailerService.sendEmail(email.payload);
}

/**
 * Send an email asynchronously via a Job
 */
export async function sendEmailAsync(
  email: Email,
  dependencies: { sendEmailJobRepository: Pick<typeof sendEmailJobRepository, 'performAsync'> } = {
    sendEmailJobRepository,
  },
): Promise<void> {
  if (!email || !(email instanceof Email)) {
    throw new Error('An instance of Email is required.');
  }

  return dependencies.sendEmailJobRepository.performAsync(email.payload);
}
