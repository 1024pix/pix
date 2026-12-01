import { expect } from 'chai';
import type { Knex } from 'knex';

import { DetachOrganizationLearnersFromCertificationResultsEventHandler } from '../../../../../../src/certification/results/application/jobs/detach-organization-learners-from-certification-results.event-handler.ts';
import { OrganizationLearnersDeletedEvent } from '../../../../../../src/shared/domain/events/OrganizationLearnersDeletedEvent.ts';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';

describe('Certification | Results | Integration | Application | Jobs | detach-organization-learners-from-certification-results', function () {
  const knexConn = knex as Knex;

  it('listens to the organization learners deletion event', function () {
    // when
    const handler = new DetachOrganizationLearnersFromCertificationResultsEventHandler();

    // then
    expect(handler.eventName).to.equal(OrganizationLearnersDeletedEvent.eventName);
  });

  describe('#handle', function () {
    it('removes the link between the deleted organization learners and their certification results', async function () {
      // given
      const deletedLearnerId = databaseBuilder.factory.buildOrganizationLearner().id;
      const otherLearnerId = databaseBuilder.factory.buildOrganizationLearner().id;
      const deletedLearnerResultId = databaseBuilder.factory.buildCertificationResult().id;
      const otherLearnerResultId = databaseBuilder.factory.buildCertificationResult().id;
      databaseBuilder.factory.buildUserCertificationResult({
        certificationResultId: deletedLearnerResultId,
        organizationLearnerId: deletedLearnerId,
      });
      databaseBuilder.factory.buildUserCertificationResult({
        certificationResultId: otherLearnerResultId,
        organizationLearnerId: otherLearnerId,
      });
      await databaseBuilder.commit();
      const event = new OrganizationLearnersDeletedEvent({ organizationLearnerIds: [deletedLearnerId] });

      // when
      const handler = new DetachOrganizationLearnersFromCertificationResultsEventHandler();
      await handler.handle({ data: event.payload });

      // then
      const userCertificationResults = await knexConn<{
        certificationResultId: string;
        organizationLearnerId: number | null;
      }>('user_certification_results').select('certificationResultId', 'organizationLearnerId');
      expect(userCertificationResults).to.have.deep.members([
        { certificationResultId: deletedLearnerResultId, organizationLearnerId: null },
        { certificationResultId: otherLearnerResultId, organizationLearnerId: otherLearnerId },
      ]);
    });
  });
});
