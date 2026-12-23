import {
  CertificationCompanionLiveAlert,
  CertificationCompanionLiveAlertStatus,
} from '../../../shared/domain/models/CertificationCompanionLiveAlert.js';

/**
 * @param {object} params
 * @param {number} params.assessmentId
 * @param {import('./index.js').CertificationCompanionAlertRepository} params.certificationCompanionAlertRepository
 * @param {import('./index.js').SupervisingEventsRepository} params.supervisingEventsRepository
 **/
export async function createCompanionAlert({
  assessmentId,
  certificationCompanionAlertRepository,
  supervisingEventsRepository,
}) {
  const companionAlert = new CertificationCompanionLiveAlert({
    assessmentId,
    status: CertificationCompanionLiveAlertStatus.ONGOING,
  });
  await certificationCompanionAlertRepository.create(companionAlert);
  await supervisingEventsRepository.notifyAssessmentChanged({ assessmentId });
}
