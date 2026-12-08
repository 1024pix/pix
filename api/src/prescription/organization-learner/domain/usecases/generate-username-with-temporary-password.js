import lodash from 'lodash';

const { isEmpty } = lodash;

import { UsernameAssignerService } from '../../../../identity-access-management/domain/services/username-assigner-service.ts';
import { UserNotAuthorizedToGenerateUsernamePasswordError } from '../../../../shared/domain/errors.js';
import { generateCode } from '../../../../shared/infrastructure/utils/code-generator.js';

const generateUsernameWithTemporaryPassword = async function ({
  organizationLearnerId,
  organizationId,
  passwordGenerator,
  cryptoService,
  authenticationMethodRepository,
  userRepository,
  prescriptionOrganizationLearnerRepository,
}) {
  const organizationLearner = await prescriptionOrganizationLearnerRepository.getLearnerInfo(organizationLearnerId);
  _checkIfStudentBelongsToOrganization(organizationLearner, organizationId);

  const studentAccount = await userRepository.get(organizationLearner.userId);
  _checkIfStudentAccountAlreadyHasUsername(studentAccount);

  const usernameAssigner = new UsernameAssignerService({ userRepository, generateCode });
  const username = await usernameAssigner.assignUsername({ userId: studentAccount.id, ...organizationLearner });

  const hasIdentityProviderPIX = await authenticationMethodRepository.hasIdentityProviderPIX({
    userId: studentAccount.id,
  });

  if (hasIdentityProviderPIX) {
    return { username };
  }

  const generatedPassword = passwordGenerator.generateSimplePassword();
  const hashedPassword = await cryptoService.hashPassword(generatedPassword);
  await authenticationMethodRepository.createPasswordThatShouldBeChanged({ userId: studentAccount.id, hashedPassword });

  return { username, generatedPassword, organizationLearnerId };
};

export { generateUsernameWithTemporaryPassword };

function _checkIfStudentBelongsToOrganization(organizationLearner, organizationId) {
  if (organizationLearner.organizationId !== organizationId) {
    throw new UserNotAuthorizedToGenerateUsernamePasswordError(
      `L'élève avec l'INE ${organizationLearner.nationalStudentId} n'appartient pas à l'organisation.`,
    );
  }
}

function _checkIfStudentAccountAlreadyHasUsername(studentAccount) {
  if (!isEmpty(studentAccount.username)) {
    throw new UserNotAuthorizedToGenerateUsernamePasswordError(
      `Ce compte utilisateur dispose déjà d'un identifiant: ${studentAccount.username}.`,
    );
  }
}
