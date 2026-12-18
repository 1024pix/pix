import { expect } from 'chai';

import { usecases } from '../../../../../../src/prescription/organization-learner/domain/usecases/index.js';
import { UserNotAuthorizedToGenerateUsernamePasswordError } from '../../../../../../src/shared/domain/errors.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Integration | UseCase | generate-username-with-temporary-password', function () {
  let organization;

  beforeEach(async function () {
    organization = databaseBuilder.factory.buildOrganization();
    await databaseBuilder.commit();
  });

  it('should generate username and temporary password', async function () {
    // given
    const user = databaseBuilder.factory.buildUser({ username: null });
    const organizationLearner = databaseBuilder.factory.buildOrganizationLearner({
      userId: user.id,
      firstName: 'toto',
      lastName: 'tutu',
      birthdate: '1981-12-20',
      organizationId: organization.id,
    });
    await databaseBuilder.commit();

    // when
    const result = await usecases.generateUsernameWithTemporaryPassword({
      organizationLearnerId: organizationLearner.id,
      organizationId: organization.id,
    });

    // then
    expect(result.username).to.be.equal('toto.tutu2012');
    expect(result).to.have.property('generatedPassword').that.is.a('string').and.not.empty;
    expect(result.organizationLearnerId).to.be.equal(organizationLearner.id);
  });

  context('when organization-learner refers to an user with a password', function () {
    it('should return an username', async function () {
      // given
      const user = await databaseBuilder.factory.buildUser.withRawPassword({ email: 'bob@example.com' });
      const learnerWithEmailPassword = databaseBuilder.factory.buildOrganizationLearner({
        userId: user.id,
        firstName: 'toto',
        lastName: 'tutu',
        birthdate: '1981-12-20',
        organizationId: organization.id,
      });
      await databaseBuilder.commit();

      // when
      const result = await usecases.generateUsernameWithTemporaryPassword({
        organizationLearnerId: learnerWithEmailPassword.id,
        organizationId: organization.id,
      });

      // then
      expect(result.username).to.be.equal('toto.tutu2012');
    });
  });

  context('when errors', function () {
    it('should throw an error when student does not belong to the organization', async function () {
      // given
      const otherLearner = databaseBuilder.factory.buildOrganizationLearner();
      await databaseBuilder.commit();

      // when
      const error = await catchErr(usecases.generateUsernameWithTemporaryPassword)({
        organizationLearnerId: otherLearner.id,
        organizationId: organization.id,
      });

      // then
      expect(error).to.be.instanceof(UserNotAuthorizedToGenerateUsernamePasswordError);
      expect(error.message).to.be.equal(
        `L'élève avec l'INE ${otherLearner.nationalStudentId} n'appartient pas à l'organisation.`,
      );
    });

    it('should throw an error when student account has already a username', async function () {
      // given
      const user = databaseBuilder.factory.buildUser({ username: 'toto' });
      const learnerWithUsername = databaseBuilder.factory.buildOrganizationLearner({
        userId: user.id,
        organizationId: organization.id,
      });
      await databaseBuilder.commit();

      // when
      const error = await catchErr(usecases.generateUsernameWithTemporaryPassword)({
        organizationLearnerId: learnerWithUsername.id,
        organizationId: organization.id,
      });

      // then
      expect(error).to.be.instanceof(UserNotAuthorizedToGenerateUsernamePasswordError);
      expect(error.message).to.be.equal(`Ce compte utilisateur dispose déjà d'un identifiant: ${user.username}.`);
    });
  });
});
