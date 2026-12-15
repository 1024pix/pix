import { expect } from 'chai';
import dayjs from 'dayjs';

import { NoCreditAvailableError } from '../../../../../src/organizational-entities/domain/errors.js';
import { ORGANIZATION_LEARNER_PARTICIPATION_STATUSES } from '../../../../../src/quest/domain/constants.js';
import { usecases } from '../../../../../src/quest/domain/usecases/index.js';
import { ORGANIZATION_FEATURE } from '../../../../../src/shared/constants.js';
import { databaseBuilder, knex } from '../../../../tooling/databases.js';
import { domainBuilder } from '../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../tooling/test-utils/error.ts';

describe('Integration | Combined course | Domain | UseCases | start-combined-course', function () {
  describe('when combined-course participation does not exist', function () {
    it('should create combined-course participation', async function () {
      //given
      const organizationId = databaseBuilder.factory.buildOrganization().id;
      const organizationLearner = databaseBuilder.factory.buildOrganizationLearner({ organizationId });
      const { id: combinedCourseId } = databaseBuilder.factory.buildCombinedCourse({
        organizationId,
        code: 'COMBINIX8',
      });
      await databaseBuilder.commit();

      //when
      await usecases.startCombinedCourse({
        userId: organizationLearner.userId,
        code: 'COMBINIX8',
      });

      //then
      const [participation] = await knex('organization_learner_participations')
        .select('organizationLearnerId', 'status', 'referenceId')
        .where({
          referenceId: combinedCourseId.toString(),
          organizationLearnerId: organizationLearner.id,
        });

      expect(participation.referenceId).to.equal(combinedCourseId.toString());
      expect(participation.organizationLearnerId).to.deep.equal(organizationLearner.id);
      expect(participation.status).to.deep.equal(ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED);
    });
    describe('when organization learner does not exist', function () {
      it('should also create organization learner', async function () {
        //given
        const user = databaseBuilder.factory.buildUser();
        const organizationId = databaseBuilder.factory.buildOrganization().id;
        databaseBuilder.factory.buildCombinedCourse({ organizationId, code: 'COMBINIX8' });

        await databaseBuilder.commit();

        const organizationLearner = domainBuilder.buildOrganizationLearner({
          firstName: user.firstName,
          lastName: user.lastName,
        });

        //when
        await usecases.startCombinedCourse({
          userId: user.id,
          code: 'COMBINIX8',
        });

        //then
        const createdOrganizationLearner = await knex('organization-learners').where({
          firstName: organizationLearner.firstName,
          lastName: organizationLearner.lastName,
        });

        const [participation] = await knex('organization_learner_participations').where({
          organizationLearnerId: createdOrganizationLearner[0].id,
        });

        expect(createdOrganizationLearner).lengthOf(1);
        expect(participation.organizationLearnerId).to.deep.equal(createdOrganizationLearner[0].id);
      });
    });
    context('Credits consumption', function () {
      describe('when an organization has available credits', function () {
        it('consumes a credit for the given organization learner and creates a participation', async function () {
          //given
          const { organization, structure } = databaseBuilder.factory.buildOrganizationWithStructure();

          const creditsFeatureId = databaseBuilder.factory.buildFeature(ORGANIZATION_FEATURE.CREDITS_MANAGEMENT).id;
          databaseBuilder.factory.buildOrganizationFeature({
            organizationId: organization.id,
            featureId: creditsFeatureId,
          });

          const creditsLotId = databaseBuilder.factory.buildCreditsLot({
            structureId: structure.id,
            count: 2,
            activationDate: dayjs().subtract(1, 'month').toDate(),
            expirationDate: dayjs().add(1, 'year').toDate(),
          }).id;

          const organizationLearner = databaseBuilder.factory.buildOrganizationLearner({
            organizationId: organization.id,
          });
          databaseBuilder.factory.buildCombinedCourse({
            organizationId: organization.id,
            code: 'COMBINIX8',
          });

          await databaseBuilder.commit();

          //when
          await usecases.startCombinedCourse({
            userId: organizationLearner.userId,
            code: 'COMBINIX8',
          });

          //then
          const participation = await knex('organization_learner_participations')
            .where({
              organizationLearnerId: organizationLearner.id,
            })
            .first();
          const consumption = await knex('credits_consumptions')
            .where({
              credit_lot_id: creditsLotId,
            })
            .first();

          expect(consumption.organization_learner_id).to.equal(organizationLearner.id);
          expect(participation.organizationLearnerId).to.equal(organizationLearner.id);
        });
      });
      describe('When credits are not available', function () {
        it('should not consume a credit nor create a participation nor create organisation learner', async function () {
          //given
          const { organization, structure } = databaseBuilder.factory.buildOrganizationWithStructure();

          const creditsFeatureId = databaseBuilder.factory.buildFeature(ORGANIZATION_FEATURE.CREDITS_MANAGEMENT).id;
          databaseBuilder.factory.buildOrganizationFeature({
            organizationId: organization.id,
            featureId: creditsFeatureId,
          });

          const creditsLotId = databaseBuilder.factory.buildCreditsLot({
            structureId: structure.id,
            count: 2,
            activationDate: dayjs().subtract(2, 'month').toDate(),
            expirationDate: dayjs().subtract(1, 'month').toDate(),
            reference: 'EXPIRED',
          }).id;

          const user = databaseBuilder.factory.buildUser();

          const combinedCourseId = databaseBuilder.factory.buildCombinedCourse({
            organizationId: organization.id,
            code: 'COMBINIX8',
          }).id;

          await databaseBuilder.commit();

          //when
          const error = await catchErr(usecases.startCombinedCourse)({
            userId: user.id,
            code: 'COMBINIX8',
          });

          //then
          const organizationLearner = await knex('organization-learners')
            .where({
              organizationId: organization.id,
              userId: user.id,
            })
            .first();
          const participation = await knex('organization_learner_participations')
            .where({
              referenceId: combinedCourseId.toString(),
            })
            .first();
          const consumption = await knex('credits_consumptions')
            .where({
              credit_lot_id: creditsLotId,
            })
            .first();

          expect(error).to.be.instanceOf(NoCreditAvailableError);
          expect(organizationLearner).to.be.undefined;
          expect(participation).to.be.undefined;
          expect(consumption).to.be.undefined;
        });
      });
    });
  });
});
