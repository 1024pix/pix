import { EventHandler } from '../../../../shared/application/jobs/event-handler.js';
import { JobTeam } from '../../../../shared/application/jobs/job-controller.js';
import { OrganizationLearnersDeletedEvent } from '../../../../shared/domain/events/OrganizationLearnersDeletedEvent.ts';
import { usecases } from '../../domain/usecases/index.js';

export class DetachOrganizationLearnersFromCertificationResultsEventHandler extends EventHandler {
  constructor() {
    super(
      'organization-learners-deleted.certification-results.event-queue',
      OrganizationLearnersDeletedEvent.eventName,
      {
        description:
          'À la suppression de prescrits (organization learners), détache ces prescrits de leurs résultats de certification',
        team: JobTeam.CERTIFICATION,
        isIdempotent: true,
      },
    );
  }

  async handle({ data }: { data: { organizationLearnerIds: number[] } }) {
    await usecases.detachOrganizationLearnersFromCertificationResults({
      organizationLearnerIds: data.organizationLearnerIds,
    });
  }
}
