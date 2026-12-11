import { config } from '../../../../../config/config.js';
import { JobTeam } from '../../../../shared/application/jobs/job-controller.js';
import { JobScheduleController } from '../../../../shared/application/jobs/job-schedule-controller.js';
import { usecases } from '../../domain/usecases/index.js';

class ScheduleSendParticipationReminderJobController extends JobScheduleController {
  constructor() {
    super('ScheduleSendParticipationReminderJob', {
      description: 'Envoie un email à tous les participants qui ont un parcours démarré entre 11 et 5 jours.',
      team: JobTeam.PRESCRIPTION,
      isIdempotent: false,
      idempotencyDebt:
        "Une seconde exécution renvoie à nouveau un email aux utilisateurs, rien ne marque qu'un utilisateur a été relancé.",
      jobCron: config.features.scheduleSendParticipationReminder.cron,
    });
  }

  get isJobEnabled() {
    return config.pgBoss.sendParticipationReminderJobEnabled;
  }

  async handle() {
    await usecases.sendParticipationReminderEmails({});
  }
}

export { ScheduleSendParticipationReminderJobController };
