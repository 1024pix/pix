import { JobController, JobTeam } from '../../../shared/application/jobs/job-controller.js';
import { ScoreDiagJob } from '../../domain/events/ScoreDiag.js';
import { evaluationUsecases } from '../../domain/usecases/index.js';

export class ScoreDiagJobController extends JobController {
  constructor() {
    super(ScoreDiagJob.name, { description: 'pocpocpoc', team: JobTeam.CERTIFICATION });
  }

  async handle({ data }) {
    const { assessmentId, locale } = data;
    await evaluationUsecases.scoreDiagAssessment({ assessmentId, locale });
  }
}
