import { JobController, JobTeam } from '../../../../shared/application/jobs/job-controller.js';
import { addCorrelationInfo } from '../../../../shared/infrastructure/execution-context-manager.js';
import {
  ExportCertificationChallengeCapacitiesJob,
  type ExportedCertificationChallengeCapacity,
} from '../../domain/models/ExportCertificationChallengeCapacitiesJob.ts';
import { usecases } from '../../domain/usecases/index.js';

/** The job as stored by pg-boss: its dates are serialized. */
type ExportCertificationChallengeCapacitiesJobData = {
  certificationCourseId: number;
  scoredAt: string;
  capacities: ExportedCertificationChallengeCapacity[];
};

export class ExportCertificationChallengeCapacitiesJobController extends JobController {
  constructor() {
    super(ExportCertificationChallengeCapacitiesJob.name, {
      description:
        "Écrit en fichier parquet, sur le stockage objet du data lake, la capacité du candidat après chaque épreuve d'une certification V3, à chaque calcul ou recalcul de son score.",
      team: JobTeam.CERTIFICATION,
      isIdempotent: true,
      isDeadLetterQueueEnabled: true,
    });
  }

  async handle({ data }: { data: ExportCertificationChallengeCapacitiesJobData }): Promise<void> {
    const { certificationCourseId, scoredAt, capacities } = data;
    addCorrelationInfo('certificationId', certificationCourseId);

    await usecases.exportCertificationChallengeCapacities({
      scoring: new ExportCertificationChallengeCapacitiesJob({
        certificationCourseId,
        scoredAt: new Date(scoredAt),
        capacities,
      }),
    });
  }
}
