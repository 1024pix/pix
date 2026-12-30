import { expect } from 'chai';
import sinon from 'sinon';

import { AnonymizeDeletedCampaignParticipations } from '../../../../src/prescription/scripts/anonymize-deleted-campaign-participations.ts';
import { databaseBuilder, knex } from '../../../tooling/databases.js';

type CampaignParticipationRow = {
  id: number;
  userId: number | null;
};

describe('Integration | Prescription | Scripts | anonymize-deleted-campaign-participations', function () {
  describe('Options', function () {
    it('has the correct options', function () {
      const script = new AnonymizeDeletedCampaignParticipations();
      const { options } = script.metaInfo as {
        options: Record<string, object>;
      };

      expect(options.dryRun).to.deep.include({ type: 'boolean', default: true });
      expect(options.throttleDelay).to.deep.include({ type: 'number', default: 200 });
      expect(options.chunkSize).to.deep.include({ type: 'number', default: 2000 });
      expect(options.startId).to.deep.include({ type: 'number', default: 1 });
    });
  });

  describe('#handle', function () {
    let script: AnonymizeDeletedCampaignParticipations;
    let logger: { info: sinon.SinonSpy; error: sinon.SinonSpy };
    let sleep: sinon.SinonStub;
    let activeParticipation: CampaignParticipationRow;

    beforeEach(async function () {
      script = new AnonymizeDeletedCampaignParticipations();
      logger = { info: sinon.spy(), error: sinon.spy() };
      sleep = sinon.stub().resolves();

      databaseBuilder.factory.buildCampaignParticipation({ id: 1, deletedAt: new Date('2024-01-03') });
      databaseBuilder.factory.buildCampaignParticipation({ id: 2, deletedAt: new Date('2024-01-03') });
      databaseBuilder.factory.buildCampaignParticipation({ id: 3, deletedAt: new Date('2024-01-03') });
      // Already anonymized deleted participation
      databaseBuilder.factory.buildCampaignParticipation({ id: 4, userId: null, deletedAt: new Date('2024-01-03') });
      activeParticipation = databaseBuilder.factory.buildCampaignParticipation({ id: 5 });

      await databaseBuilder.commit();
    });

    context('when dryRun is true', function () {
      it('does not update any participation and logs the number of participations to anonymize', async function () {
        // when
        await script.handle({
          command: 'anonymize-deleted-campaign-participations',
          logger: logger as never,
          options: { dryRun: true, chunkSize: 2, throttleDelay: 0, startId: 1 },
          dependencies: { sleep },
        });

        // then
        const participationsWithUser = await knex<CampaignParticipationRow>('campaign-participations')
          .whereNotNull('userId')
          .pluck('id');
        expect(participationsWithUser).to.have.members([1, 2, 3, 5]);
        expect(sleep).to.have.been.calledWith(0);
        expect(logger.info).to.have.been.calledWith('Script execution finished: 3 participations to anonymize');
      });
    });

    context('when dryRun is false', function () {
      it('sets userId to null only for deleted participations', async function () {
        // when
        await script.handle({
          command: 'anonymize-deleted-campaign-participations',
          logger: logger as never,
          options: { dryRun: false, chunkSize: 2, throttleDelay: 10, startId: 1 },
          dependencies: { sleep },
        });

        // then
        const deletedParticipationUserIds = await knex<CampaignParticipationRow>('campaign-participations')
          .whereIn('id', [1, 2, 3, 4])
          .pluck('userId');
        expect(deletedParticipationUserIds).to.deep.equal([null, null, null, null]);

        const untouchedParticipation = await knex<CampaignParticipationRow>('campaign-participations')
          .where({ id: activeParticipation.id })
          .first();
        expect(untouchedParticipation?.userId).to.equal(activeParticipation.userId);

        expect(sleep).to.have.been.calledWith(10);
        expect(logger.info).to.have.been.calledWith('Script execution finished: 3 participations anonymized');
      });

      it('resumes from the given startId', async function () {
        // when
        await script.handle({
          command: 'anonymize-deleted-campaign-participations',
          logger: logger as never,
          options: { dryRun: false, chunkSize: 2, throttleDelay: 0, startId: 2 },
          dependencies: { sleep },
        });

        // then
        const firstParticipation = await knex<CampaignParticipationRow>('campaign-participations')
          .where({ id: 1 })
          .first();
        expect(firstParticipation?.userId).not.to.equal(null);
        expect(logger.info).to.have.been.calledWith('Script execution finished: 2 participations anonymized');
      });
    });
  });
});
