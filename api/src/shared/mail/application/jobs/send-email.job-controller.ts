import { JobController, JobTeam } from '../../../application/jobs/job-controller.js';
import { JobConcurrency } from '../../../infrastructure/jobs/default-config.js';
import { Email, type EmailProps } from '../../domain/models/Email.ts';
import * as emailRepository from '../../infrastructure/repositories/email.repository.ts';

type SendEmailJobParams = {
  data: EmailProps;
  dependencies?: { emailRepository: Pick<typeof emailRepository, 'sendEmail'> };
};

export class SendEmailJobController extends JobController {
  constructor() {
    super('SendEmailJob', {
      description: "Envoie un email via le fournisseur configuré. Tous les emails de l'API transitent par cette file.",
      team: JobTeam.STAFF,
      isIdempotent: false,
      idempotencyDebt: "Chaque exécution renvoie l'email.",
      localConcurrency: JobConcurrency.HIGH,
    });
  }

  async handle({ data, dependencies = { emailRepository } }: SendEmailJobParams): Promise<void> {
    const email = new Email(data);
    await dependencies.emailRepository.sendEmail(email);
  }
}
