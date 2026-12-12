import * as certificationEvaluationApi from '../../../evaluation/application/api/certification-evaluation-api.js';

type CertificationEvaluationApi = typeof certificationEvaluationApi;
type RescoringEvent = { certificationCourseId: number };

export async function endAssessmentByInvigilator({
  certificationCourseId,
  dependencies = { certificationEvaluationApi },
}: {
  certificationCourseId: number;
  dependencies?: { certificationEvaluationApi: Pick<CertificationEvaluationApi, 'endAssessmentByInvigilator'> };
}): Promise<void> {
  return dependencies.certificationEvaluationApi.endAssessmentByInvigilator({ certificationCourseId });
}

export async function rescoreV3Certification({
  event,
  dependencies = { certificationEvaluationApi },
}: {
  event: RescoringEvent;
  dependencies?: { certificationEvaluationApi: Pick<CertificationEvaluationApi, 'rescoreV3Certification'> };
}): Promise<void> {
  return dependencies.certificationEvaluationApi.rescoreV3Certification({ event });
}

export async function rescoreV2Certification({
  event,
  dependencies = { certificationEvaluationApi },
}: {
  event: RescoringEvent;
  dependencies?: { certificationEvaluationApi: Pick<CertificationEvaluationApi, 'rescoreV2Certification'> };
}): Promise<void> {
  return dependencies.certificationEvaluationApi.rescoreV2Certification({ event });
}
