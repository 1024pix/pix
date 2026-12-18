import { expect } from 'chai';

import { OrganizationLearner } from '../../../../../../src/prescription/organization-learner/application/api/models/OrganizationLearner.js';
import { OrganizationLearnerForCertificationResult } from '../../../../../../src/prescription/organization-learner/application/api/models/OrganizationLearnerForCertificationResult.js';
import * as organizationLearnersApi from '../../../../../../src/prescription/organization-learner/application/api/organization-learners-api.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';
import * as organizationLearnersApiFake from '../../../tooling/organization-learners-api.fake.ts';

describe('Integration | API | Organization Learner', function () {
  let fake;
  beforeEach(function () {
    fake = organizationLearnersApiFake.getFake();
  });

  describe('#find', function () {
    context('when there is no pagination', function () {
      it('should return all learners', async function () {
        // given fake data
        const givenOrgaLearners = fake.given.organizationLearnersForOrganization([
          {
            firstName: 'AURELIE',
            lastName: 'DESBOIS',
            division: 'Terminale ES',
          },
          {
            firstName: 'AURELIE',
            lastName: 'DESBOIS',
            division: 'Terminale 5 S-SVT',
          },
        ]);
        const [noiseLearner] = fake.given.organizationLearnersForOrganization([
          {
            firstName: 'Yannick',
            lastName: 'Desvilles',
            division: 'Seconde 3',
          },
        ]);
        const organizationId = givenOrgaLearners[0].organizationId;
        // given real data
        databaseBuilder.factory.buildOrganization({ id: organizationId });
        databaseBuilder.factory.buildOrganization({ id: noiseLearner.organizationId });
        [givenOrgaLearners[0].userId, givenOrgaLearners[1].userId, noiseLearner.userId].forEach((userId) =>
          databaseBuilder.factory.buildUser({ id: userId }),
        );
        databaseBuilder.factory.buildOrganizationLearner({
          id: givenOrgaLearners[0].organizationLearnerId,
          organizationId,
          firstName: 'AURELIE',
          lastName: 'DESBOIS',
          attributes: JSON.stringify({ 'Libellé classe': 'Terminale ES' }),
          userId: givenOrgaLearners[0].userId,
        });
        databaseBuilder.factory.buildOrganizationLearner({
          id: givenOrgaLearners[1].organizationLearnerId,
          organizationId,
          firstName: 'AURELIE',
          lastName: 'DESBOIS',
          attributes: JSON.stringify({ 'Libellé classe': 'Terminale 5 S-SVT' }),
          userId: givenOrgaLearners[1].userId,
        });
        databaseBuilder.factory.buildOrganizationLearner({
          id: noiseLearner.organizationLearnerId,
          organizationId: noiseLearner.organizationId,
          firstName: 'Yannick',
          lastName: 'Desvilles',
          attributes: JSON.stringify({ 'Libellé classe': 'Seconde 3' }),
          userId: noiseLearner.userId,
        });
        await databaseBuilder.commit();

        // when
        const { organizationLearners: realResults } = await organizationLearnersApi.find({
          organizationId,
        });
        const { organizationLearners: fakeResults } = await fake.find({
          organizationId,
        });

        // then
        expect(realResults).to.deep.members([
          new OrganizationLearner({
            id: givenOrgaLearners[0].organizationLearnerId,
            firstName: 'AURELIE',
            lastName: 'DESBOIS',
            features: undefined,
            userId: givenOrgaLearners[0].userId,
            organizationId,
            'Libellé classe': 'Terminale ES',
          }),
          new OrganizationLearner({
            id: givenOrgaLearners[1].organizationLearnerId,
            firstName: 'AURELIE',
            lastName: 'DESBOIS',
            features: undefined,
            userId: givenOrgaLearners[1].userId,
            organizationId,
            'Libellé classe': 'Terminale 5 S-SVT',
          }),
        ]);
        expect(fakeResults).to.deep.equal(realResults);
      });
    });

    context('when there is only a pagination', function () {
      it('should return all learners from the selected page', async function () {
        const organizationId = databaseBuilder.factory.buildOrganization().id;
        databaseBuilder.factory.buildOrganizationLearner({
          organizationId,
          lastName: 'Arachibal',
        });
        const organizationLearner2Id = databaseBuilder.factory.buildOrganizationLearner({
          organizationId,
          lastName: 'Zoro',
        }).id;
        await databaseBuilder.commit();
        // when
        const { organizationLearners } = await organizationLearnersApi.find({
          organizationId,
          page: { size: 1, number: 2 },
        });

        // then
        expect(organizationLearners.map(({ id }) => id)).to.have.members([organizationLearner2Id]);
      });
    });
  });

  describe('#findByDivisions', function () {
    it('should return learners of the organization belonging to the divisions regardless of their case', async function () {
      // given
      const organizationId = databaseBuilder.factory.buildOrganization({ type: 'SCO', isManagingStudents: true }).id;
      const learnerInDivision = databaseBuilder.factory.buildOrganizationLearner({ organizationId, division: '3A' });
      databaseBuilder.factory.buildOrganizationLearner({ organizationId, division: '3B' });
      await databaseBuilder.commit();

      // when
      const { organizationLearners } = await organizationLearnersApi.findByDivisions({
        organizationId,
        divisions: ['3a'],
      });

      // then
      expect(organizationLearners).to.deep.equal([new OrganizationLearnerForCertificationResult(learnerInDivision)]);
    });
  });

  describe('#findByOrganizationUAI', function () {
    it('should return learners of the organizations with the given UAI', async function () {
      // given
      const organizationId = databaseBuilder.factory.buildOrganization({ externalId: '0123456A' }).id;
      const learner = databaseBuilder.factory.buildOrganizationLearner({ organizationId });
      const otherOrganizationId = databaseBuilder.factory.buildOrganization({ externalId: '9876543Z' }).id;
      databaseBuilder.factory.buildOrganizationLearner({ organizationId: otherOrganizationId });
      await databaseBuilder.commit();

      // when
      const { organizationLearners } = await organizationLearnersApi.findByOrganizationUAI({ uai: '0123456A' });

      // then
      expect(organizationLearners).to.deep.equal([new OrganizationLearnerForCertificationResult(learner)]);
    });
  });

  describe('#get', function () {
    it('should return the learner corresponding to the id', async function () {
      const organizationId = databaseBuilder.factory.buildOrganization().id;
      const organizationLearnerId = databaseBuilder.factory.buildOrganizationLearner({
        organizationId,
      }).id;
      await databaseBuilder.commit();
      // when
      const learner = await organizationLearnersApi.get(organizationLearnerId);

      // then
      expect(learner.id).to.equal(organizationLearnerId);
      expect(learner).instanceOf(OrganizationLearner);
    });
  });

  describe('#findByUserId', function () {
    it('should return empty array if no user match', async function () {
      //when
      const learners = await organizationLearnersApi.findByUserId(123);

      // then
      expect(learners).lengthOf(0);
    });
    it('should return organization learner associated to a given userId', async function () {
      // given
      const organizationId = databaseBuilder.factory.buildOrganization().id;

      const learner = databaseBuilder.factory.buildOrganizationLearner({
        organizationId,
      });
      const otherLearnerWithSameUser = databaseBuilder.factory.buildOrganizationLearner({
        userId: learner.userId,
      });
      databaseBuilder.factory.buildOrganizationLearner({
        organizationId,
      });

      await databaseBuilder.commit();

      // when
      const learners = await organizationLearnersApi.findByUserId(learner.userId);

      // then
      expect(learners).lengthOf(2);
      expect(learners).deep.members([
        {
          id: learner.id,
          firstName: learner.firstName,
          lastName: learner.lastName,
          features: learner.features,
          userId: learner.userId,
          organizationId: learner.organizationId,
          division: undefined,
        },
        {
          id: otherLearnerWithSameUser.id,
          firstName: otherLearnerWithSameUser.firstName,
          lastName: otherLearnerWithSameUser.lastName,
          features: otherLearnerWithSameUser.features,
          userId: otherLearnerWithSameUser.userId,
          organizationId: otherLearnerWithSameUser.organizationId,
          division: undefined,
        },
      ]);
    });
  });
});
