import { expect } from 'chai';
import type { Knex } from 'knex';
import sinon from 'sinon';

import { AnonymizeAssessmentsForDeletedParticipations } from '../../../../src/prescription/scripts/anonymize-assessments-for-deleted-participations.ts';
import { databaseBuilder, knex as defaultKnex } from '../../../tooling/databases.js';

type AssessmentRow = {
  id: number;
  campaignParticipationId: number | null;
  updatedAt: Date;
};

const knex = defaultKnex as Knex;

describe('Integration | Prescription | Scripts | anonymize-assessments-for-deleted-participations', function () {
  describe('Options', function () {
    it('has the correct options', function () {
      const script = new AnonymizeAssessmentsForDeletedParticipations();
      const { options } = script.metaInfo as {
        options: Record<string, object>;
      };

      expect(options.dryRun).to.deep.include({
        type: 'boolean',
        default: true,
      });
      expect(options.throttleDelay).to.deep.include({
        type: 'number',
        default: 200,
      });
      expect(options.chunkSize).to.deep.include({
        type: 'number',
        default: 2000,
      });
      expect(options.startId).to.deep.include({ type: 'number', default: 1 });
    });
  });

  describe('#handle', function () {
    let script: AnonymizeAssessmentsForDeletedParticipations;
    let logger: { info: sinon.SinonSpy };
    let sleep: sinon.SinonStub;
    let activeAssessmentId: number;
    let anonymizedUserAssessmentId: number;

    beforeEach(async function () {
      script = new AnonymizeAssessmentsForDeletedParticipations();
      logger = { info: sinon.spy() };
      sleep = sinon.stub().resolves();

      databaseBuilder.factory.buildCampaignParticipation({
        id: 1,
        userId: null,
        deletedAt: new Date('2024-01-03'),
      });
      databaseBuilder.factory.buildAssessment({
        id: 1,
        campaignParticipationId: 1,
        type: 'CAMPAIGN',
        createdAt: new Date('2024-01-01'),
        updatedAt: new Date('2024-01-05'),
      });
      databaseBuilder.factory.buildAssessment({
        id: 2,
        campaignParticipationId: 1,
        type: 'CAMPAIGN',
        isImproving: true,
        createdAt: new Date('2024-01-02'),
        updatedAt: new Date('2024-01-05'),
      });

      databaseBuilder.factory.buildCampaignParticipation({
        id: 2,
        userId: null,
        deletedAt: new Date('2024-01-03'),
      });
      databaseBuilder.factory.buildAssessment({
        id: 3,
        campaignParticipationId: 2,
        type: 'CAMPAIGN',
        createdAt: new Date('2024-01-01'),
        updatedAt: new Date('2024-01-05'),
      });
      databaseBuilder.factory.buildAssessment({
        id: 4,
        campaignParticipationId: 2,
        type: 'CAMPAIGN',
        isImproving: true,
        createdAt: new Date('2024-01-02'),
        updatedAt: new Date('2024-01-05'),
      });

      databaseBuilder.factory.buildCampaignParticipation({
        id: 3,
        userId: null,
        deletedAt: new Date('2024-01-03'),
      });
      databaseBuilder.factory.buildAssessment({
        id: 5,
        campaignParticipationId: 3,
        type: 'CAMPAIGN',
        createdAt: new Date('2024-01-01'),
        updatedAt: new Date('2024-01-05'),
      });
      databaseBuilder.factory.buildAssessment({
        id: 6,
        campaignParticipationId: 3,
        type: 'CAMPAIGN',
        isImproving: true,
        createdAt: new Date('2024-01-02'),
        updatedAt: new Date('2024-01-05'),
      });

      const activeParticipation = databaseBuilder.factory.buildCampaignParticipation();
      activeAssessmentId = databaseBuilder.factory.buildAssessment({
        campaignParticipationId: activeParticipation.id,
        type: 'CAMPAIGN',
      }).id;

      // A participation detached from an anonymized user is not deleted: its results must stay available
      const anonymizedUserParticipation = databaseBuilder.factory.buildCampaignParticipation({ userId: null });
      anonymizedUserAssessmentId = databaseBuilder.factory.buildAssessment({
        campaignParticipationId: anonymizedUserParticipation.id,
        type: 'CAMPAIGN',
      }).id;

      await databaseBuilder.commit();
    });

    context('when dryRun is true', function () {
      it('does not update any assessment and logs the number of assessments to anonymize', async function () {
        // when
        await script.handle({
          command: 'anonymize-assessments-for-deleted-participations',
          logger: logger as never,
          options: { dryRun: true, chunkSize: 2, throttleDelay: 0, startId: 0 },
          dependencies: { sleep },
        });

        // then
        const assessmentsWithParticipation =
          await knex<AssessmentRow>('assessments').whereNotNull('campaignParticipationId');
        expect(assessmentsWithParticipation).to.have.lengthOf(8);
        expect(sleep).to.have.been.calledWith(0);
        expect(logger.info).to.have.been.calledWith('Script execution finished: 6 assessments to anonymize');
      });
    });

    context('when dryRun is false', function () {
      it('removes campaignParticipationId only from assessments of deleted participations', async function () {
        // when
        await script.handle({
          command: 'anonymize-assessments-for-deleted-participations',
          logger: logger as never,
          options: {
            dryRun: false,
            chunkSize: 2,
            throttleDelay: 10,
            startId: 0,
          },
          dependencies: { sleep },
        });

        // then
        const anonymizedAssessments = await knex<AssessmentRow>('assessments')
          .whereIn('id', [1, 2, 3, 4, 5, 6])
          .select('campaignParticipationId', 'updatedAt');
        expect(anonymizedAssessments).to.have.lengthOf(6);
        anonymizedAssessments.forEach(({ campaignParticipationId, updatedAt }) => {
          expect(campaignParticipationId).to.equal(null);
          expect(updatedAt).to.be.above(new Date('2024-01-05'));
        });

        const untouchedAssessments = await knex<AssessmentRow>('assessments')
          .whereIn('id', [activeAssessmentId, anonymizedUserAssessmentId])
          .whereNotNull('campaignParticipationId');
        expect(untouchedAssessments).to.have.lengthOf(2);

        expect(sleep).to.have.been.calledWith(10);
        expect(logger.info).to.have.been.calledWith('Script execution finished: 6 assessments anonymized');
      });

      it('resumes from the given startId', async function () {
        // when
        await script.handle({
          command: 'anonymize-assessments-for-deleted-participations',
          logger: logger as never,
          options: {
            dryRun: false,
            chunkSize: 2,
            throttleDelay: 0,
            startId: 2,
          },
          dependencies: { sleep },
        });

        // then
        const stillLinkedAssessments = await knex<AssessmentRow>('assessments')
          .whereIn('id', [1, 2])
          .pluck('campaignParticipationId');
        expect(
          stillLinkedAssessments.filter((campaignParticipationId) => campaignParticipationId !== null),
        ).to.deep.equal([1, 1]);
        expect(logger.info).to.have.been.calledWith('Script execution finished: 4 assessments anonymized');
      });
    });
  });
});
