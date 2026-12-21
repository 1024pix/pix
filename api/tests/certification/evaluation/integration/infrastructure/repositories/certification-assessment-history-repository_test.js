import { expect } from 'chai';

import { knex } from '../../../../../../db/knex-database-connection.js';
import { saveMany } from '../../../../../../src/certification/evaluation/infrastructure/repositories/certification-assessment-history-repository.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

describe('Integration | Infrastructure | Repository | CertificationChallengeCapacityRepository', function () {
  describe('#saveMany', function () {
    describe('when there is no certification challenge capacity', function () {
      it('should save the certification challenge capacities', async function () {
        // given
        const answerId1 = databaseBuilder.factory.buildAnswer().id;
        const answerId2 = databaseBuilder.factory.buildAnswer().id;
        const certificationChallenge1 = databaseBuilder.factory.buildCertificationChallenge();
        const certificationChallenge2 = databaseBuilder.factory.buildCertificationChallenge();

        const firstCertificationAssessmentHistory =
          domainBuilder.certification.evaluation.buildCertificationAssessmentHistory({
            capacityHistory: [
              domainBuilder.certification.evaluation.buildCertificationChallengeCapacity({
                answerId: answerId1,
                certificationChallengeId: certificationChallenge1.id,
                capacity: 10,
              }),
            ],
          });
        const secondCertificationAssessmentHistory =
          domainBuilder.certification.evaluation.buildCertificationAssessmentHistory({
            capacityHistory: [
              domainBuilder.certification.evaluation.buildCertificationChallengeCapacity({
                answerId: answerId2,
                certificationChallengeId: certificationChallenge2.id,
                capacity: 20,
              }),
            ],
          });

        await databaseBuilder.commit();

        // when
        await saveMany([firstCertificationAssessmentHistory, secondCertificationAssessmentHistory]);

        // then
        const capacities = await knex('certification-challenge-capacities').select();
        expect(capacities).to.have.lengthOf(2);
        const [firstCapacity, secondCapacity] = capacities.map(({ createdAt, ...capacity }) => capacity);
        expect(firstCapacity).to.deep.equal({
          answerId: answerId1,
          certificationChallengeId: certificationChallenge1.id,
          capacity: 10,
        });
        expect(secondCapacity).to.deep.equal({
          answerId: answerId2,
          certificationChallengeId: certificationChallenge2.id,
          capacity: 20,
        });
      });
    });

    describe('when a certification challenge capacity already exists', function () {
      it('should update the preexisting certification challenge capacity', async function () {
        // given
        const answerId1 = databaseBuilder.factory.buildAnswer().id;
        const answerId2 = databaseBuilder.factory.buildAnswer().id;
        const certificationChallenge1 = databaseBuilder.factory.buildCertificationChallenge();
        const certificationChallenge2 = databaseBuilder.factory.buildCertificationChallenge();

        databaseBuilder.factory.buildCertificationChallengeCapacity({
          certificationChallengeId: certificationChallenge1.id,
          capacity: 0,
        });

        await databaseBuilder.commit();

        const capacityHistory = [
          domainBuilder.certification.evaluation.buildCertificationChallengeCapacity({
            answerId: answerId1,
            certificationChallengeId: certificationChallenge1.id,
            capacity: 10,
          }),
          domainBuilder.certification.evaluation.buildCertificationChallengeCapacity({
            answerId: answerId2,
            certificationChallengeId: certificationChallenge2.id,
            capacity: 20,
          }),
        ];

        const certificationAssessmentHistory =
          domainBuilder.certification.evaluation.buildCertificationAssessmentHistory({
            capacityHistory,
          });

        // when
        await saveMany([certificationAssessmentHistory]);

        // then
        const capacities = await knex('certification-challenge-capacities').select();
        expect(capacities).to.have.lengthOf(2);
        const [firstCapacity, secondCapacity] = capacities.map(({ createdAt, ...capacity }) => capacity);
        expect(firstCapacity).to.deep.equal({
          answerId: answerId1,
          certificationChallengeId: certificationChallenge1.id,
          capacity: 10,
        });
        expect(secondCapacity).to.deep.equal({
          answerId: answerId2,
          certificationChallengeId: certificationChallenge2.id,
          capacity: 20,
        });
      });
    });
  });
});
