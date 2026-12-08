import { expect } from 'chai';

import { usecases } from '../../../../../../src/prescription/organization-learner/domain/usecases/index.js';
import {
  OrganizationLearnerAlreadyLinkedToUserError,
  OrganizationLearnerNotFound,
} from '../../../../../../src/shared/domain/errors.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

const { generateUsername } = usecases;

describe('Integration | UseCase | generate-username', function () {
  let organization;

  const studentInformation = {
    firstName: 'Joe',
    lastName: 'Poe',
    birthdate: '1992-02-02',
  };

  beforeEach(async function () {
    organization = databaseBuilder.factory.buildOrganization();
    await databaseBuilder.commit();
  });

  context('When organizationLearner matched and student is not already reconciled', function () {
    it('should return generated username', async function () {
      // given
      databaseBuilder.factory.buildOrganizationLearner({
        userId: null,
        organizationId: organization.id,
        ...studentInformation,
      });
      await databaseBuilder.commit();

      // when
      const result = await generateUsername({
        studentInformation,
        organizationId: organization.id,
      });

      // then
      expect(result).to.equal('joe.poe0202');
    });
  });

  context('When no organizationLearner found matching organization and birthdate', function () {
    it('should throw a OrganizationLearnerNotFound error', async function () {
      // given
      databaseBuilder.factory.buildOrganizationLearner(studentInformation);
      await databaseBuilder.commit();

      // when
      const result = await catchErr(generateUsername)({
        studentInformation,
        organizationId: organization.id,
      });

      // then
      expect(result).to.be.instanceof(OrganizationLearnerNotFound);
      expect(result.message).to.equal('There were no organizationLearners matching with organization and birthdate');
    });
  });

  context('When organizationLearner matching birthdate is found in organization', function () {
    context('When no organizationLearner found matching with firstname and lastname', function () {
      it('should throw a OrganizationLearnerNotFound error', async function () {
        // given
        databaseBuilder.factory.buildOrganizationLearner({
          organizationId: organization.id,
          firstName: 'Jane',
          lastName: 'Doe',
          birthdate: '1992-02-02',
        });
        await databaseBuilder.commit();

        // when
        const result = await catchErr(generateUsername)({
          studentInformation,
          organizationId: organization.id,
        });

        // then
        expect(result).to.be.instanceof(OrganizationLearnerNotFound);
        expect(result.message).to.equal('There were no organizationLearners matching with names');
      });
    });
  });

  context('When student is already reconciled in the same organization', function () {
    context('When connected with email', function () {
      it('should return a OrganizationLearnerAlreadyLinkedToUser error with a specific code', async function () {
        // given
        const user = databaseBuilder.factory.buildUser.withRawPassword({ email: 'email@example.net' });
        databaseBuilder.factory.buildOrganizationLearner({
          userId: user.id,
          organizationId: organization.id,
          ...studentInformation,
        });
        await databaseBuilder.commit();

        // when
        const result = await catchErr(generateUsername)({
          studentInformation,
          organizationId: organization.id,
        });

        // then
        expect(result).to.be.instanceof(OrganizationLearnerAlreadyLinkedToUserError);
        expect(result.message).to.equal('Un compte existe déjà pour l‘élève dans le même établissement.');
        expect(result.code).to.equal('ACCOUNT_WITH_EMAIL_ALREADY_EXIST_FOR_THE_SAME_ORGANIZATION');
        expect(result.meta).to.deep.equal({ shortCode: 'S51', value: 'e***@example.net' });
      });
    });

    context('When connected with username', function () {
      it('should return a OrganizationLearnerAlreadyLinkedToUser error with a specific code', async function () {
        // given
        const user = databaseBuilder.factory.buildUser.withRawPassword({ username: 'joe.poe0202' });
        databaseBuilder.factory.buildOrganizationLearner({
          userId: user.id,
          organizationId: organization.id,
          ...studentInformation,
        });
        await databaseBuilder.commit();

        // when
        const result = await catchErr(generateUsername)({
          studentInformation,
          organizationId: organization.id,
        });

        // then
        expect(result).to.be.instanceof(OrganizationLearnerAlreadyLinkedToUserError);
        expect(result.message).to.equal('Un compte existe déjà pour l‘élève dans le même établissement.');
        expect(result.code).to.equal('ACCOUNT_WITH_USERNAME_ALREADY_EXIST_FOR_THE_SAME_ORGANIZATION');
        expect(result.meta).to.deep.equal({ shortCode: 'S52', value: 'j***.p***2' });
      });
    });

    context('When connected with samlId', function () {
      it('should return a OrganizationLearnerAlreadyLinkedToUser error with a specific code', async function () {
        // given
        const user = databaseBuilder.factory.buildUser();
        databaseBuilder.factory.buildAuthenticationMethod.withGarAsIdentityProvider({ userId: user.id });
        databaseBuilder.factory.buildOrganizationLearner({
          userId: user.id,
          organizationId: organization.id,
          ...studentInformation,
        });
        await databaseBuilder.commit();

        // when
        const result = await catchErr(generateUsername)({
          studentInformation,
          organizationId: organization.id,
        });

        // then
        expect(result).to.be.instanceof(OrganizationLearnerAlreadyLinkedToUserError);
        expect(result.message).to.equal('Un compte existe déjà pour l‘élève dans le même établissement.');
        expect(result.code).to.equal('ACCOUNT_WITH_GAR_ALREADY_EXIST_FOR_THE_SAME_ORGANIZATION');
        expect(result.meta).to.deep.equal({ shortCode: 'S53', value: null });
      });
    });
  });

  context('When student is already reconciled in others organizations', function () {
    context('When connected with email', function () {
      it('should return a OrganizationLearnerAlreadyLinkedToUser error with specific error', async function () {
        // given
        const user = databaseBuilder.factory.buildUser.withRawPassword({ email: 'email@example.net' });
        // Organization Learner in another organization
        databaseBuilder.factory.buildOrganizationLearner({
          nationalStudentId: 'INE123',
          userId: user.id,
          ...studentInformation,
        });
        // Organization Learner in given organization
        databaseBuilder.factory.buildOrganizationLearner({
          userId: null,
          nationalStudentId: 'INE123',
          organizationId: organization.id,
          ...studentInformation,
        });
        await databaseBuilder.commit();

        // when
        const result = await catchErr(generateUsername)({
          studentInformation,
          organizationId: organization.id,
        });

        // then
        expect(result).to.be.instanceof(OrganizationLearnerAlreadyLinkedToUserError);
        expect(result.message).to.equal('Un compte existe déjà pour l‘élève dans un autre établissement.');
        expect(result.code).to.equal('ACCOUNT_WITH_EMAIL_ALREADY_EXIST_FOR_ANOTHER_ORGANIZATION');
        expect(result.meta).to.deep.equal({ shortCode: 'S61', value: 'e***@example.net' });
      });
    });

    context('When connected with username', function () {
      it('should return a OrganizationLearnerAlreadyLinkedToUser error with specific error', async function () {
        // given
        const user = databaseBuilder.factory.buildUser.withRawPassword({ username: 'joe.poe0202' });
        // Organization Learner in another organization
        databaseBuilder.factory.buildOrganizationLearner({
          nationalStudentId: 'INE123',
          userId: user.id,
          ...studentInformation,
        });
        // Organization Learner in given organization
        databaseBuilder.factory.buildOrganizationLearner({
          userId: null,
          nationalStudentId: 'INE123',
          organizationId: organization.id,
          ...studentInformation,
        });
        await databaseBuilder.commit();

        // when
        const result = await catchErr(generateUsername)({
          studentInformation,
          organizationId: organization.id,
        });

        // then
        expect(result).to.be.instanceof(OrganizationLearnerAlreadyLinkedToUserError);
        expect(result.message).to.equal('Un compte existe déjà pour l‘élève dans un autre établissement.');
        expect(result.code).to.equal('ACCOUNT_WITH_USERNAME_ALREADY_EXIST_FOR_ANOTHER_ORGANIZATION');
        expect(result.meta).to.deep.equal({ shortCode: 'S62', value: 'j***.p***2' });
      });
    });

    context('When connected with samlId', function () {
      it('should return a OrganizationLearnerAlreadyLinkedToUser error with specific error', async function () {
        // given
        const user = databaseBuilder.factory.buildUser();
        databaseBuilder.factory.buildAuthenticationMethod.withGarAsIdentityProvider({ userId: user.id });
        // Organization Learner in another organization
        databaseBuilder.factory.buildOrganizationLearner({
          nationalStudentId: 'INE123',
          userId: user.id,
          ...studentInformation,
        });
        // Organization Learner in given organization
        databaseBuilder.factory.buildOrganizationLearner({
          userId: null,
          nationalStudentId: 'INE123',
          organizationId: organization.id,
          ...studentInformation,
        });
        await databaseBuilder.commit();

        // when
        const result = await catchErr(generateUsername)({
          studentInformation,
          organizationId: organization.id,
        });

        // then
        expect(result).to.be.instanceof(OrganizationLearnerAlreadyLinkedToUserError);
        expect(result.message).to.equal('Un compte existe déjà pour l‘élève dans un autre établissement.');
        expect(result.code).to.equal('ACCOUNT_WITH_GAR_ALREADY_EXIST_FOR_ANOTHER_ORGANIZATION');
        expect(result.meta).to.deep.equal({ shortCode: 'S63', value: null });
      });
    });
  });
});
