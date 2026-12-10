import { expect } from 'chai';
import type { Knex } from 'knex';

import { DetachUsersFromCertificationResultsEventHandler } from '../../../../../../src/certification/results/application/jobs/detach-users-from-certification-results.event-handler.ts';
import { AnonymizeUsersEvent } from '../../../../../../src/shared/domain/events/AnonymizeUsersEvent.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';

describe('Certification | Results | Integration | Application | Jobs | detach-users-from-certification-results', function () {
  const knexConn = knex as Knex;

  it('listens to the users anonymization event', function () {
    // when
    const handler = new DetachUsersFromCertificationResultsEventHandler();

    // then
    expect(handler.eventName).to.equal(AnonymizeUsersEvent.eventName);
  });

  describe('#handle', function () {
    it('removes the link between the anonymized user and their certification results', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      const updatedByUserId = databaseBuilder.factory.buildUser().id;
      const certificationResultId = databaseBuilder.factory.buildCertificationResult().id;
      databaseBuilder.factory.buildUserCertificationResult({ certificationResultId, userId });
      await databaseBuilder.commit();

      const event = new AnonymizeUsersEvent({ userId, updatedByUserId });

      // when
      const handler = new DetachUsersFromCertificationResultsEventHandler();
      await handler.handle({ data: event.payload });

      // then
      const userCertificationResult = await knexConn<{ certificationResultId: string; userId: number | null }>(
        'user_certification_results',
      )
        .select('userId')
        .where({ certificationResultId })
        .first();
      expect(userCertificationResult).to.deep.equal({ userId: null });
    });

    it('handles several users', async function () {
      // given
      const userId1 = databaseBuilder.factory.buildUser().id;
      const certificationResultId1 = databaseBuilder.factory.buildCertificationResult().id;
      databaseBuilder.factory.buildUserCertificationResult({
        certificationResultId: certificationResultId1,
        userId: userId1,
      });

      const userId2 = databaseBuilder.factory.buildUser().id;
      const certificationResultId2 = databaseBuilder.factory.buildCertificationResult().id;
      databaseBuilder.factory.buildUserCertificationResult({
        certificationResultId: certificationResultId2,
        userId: userId2,
      });

      const updatedByUserId = databaseBuilder.factory.buildUser().id;

      await databaseBuilder.commit();

      const event = new AnonymizeUsersEvent({ userIds: [userId1, userId2], updatedByUserId });

      // when
      const handler = new DetachUsersFromCertificationResultsEventHandler();
      await handler.handle({ data: event.payload });

      // then
      const userCertificationResult = await knexConn<{ certificationResultId: string; userId: number | null }>(
        'user_certification_results',
      )
        .select('userId')
        .whereIn('certificationResultId', [certificationResultId1, certificationResultId2]);
      expect(userCertificationResult).to.deep.equal([{ userId: null }, { userId: null }]);
    });
  });
});
