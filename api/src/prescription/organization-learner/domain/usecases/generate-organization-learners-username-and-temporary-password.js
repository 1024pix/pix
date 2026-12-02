import { UserNotAuthorizedToUpdatePasswordError } from '../../../../shared/domain/errors.js';
import { generateCode } from '../../../../shared/infrastructure/utils/code-generator.js';
import { OrganizationLearnerPasswordResetDTO } from '../models/OrganizationLearnerPasswordResetDTO.js';

const ORGANIZATION_LEARNER_DOES_NOT_BELONG_TO_ORGANIZATION_CODE =
  'ORGANIZATION_LEARNER_DOES_NOT_BELONG_TO_ORGANIZATION';
const ORGANIZATION_LEARNER_WITHOUT_USERNAME_CODE = 'ORGANIZATION_LEARNER_WITHOUT_USERNAME';

export const generateOrganizationLearnersUsernameAndTemporaryPassword = async function ({
  organizationId,
  organizationLearnersId,
  userId,
  cryptoService,
  passwordGenerator,
  authenticationMethodRepository,
  organizationRepository,
  organizationLearnerIdentityRepository,
  userRepository,
  userLoginRepository,
}) {
  const organization = await organizationRepository.get(organizationId);

  let organizationLearnerIdentities = await organizationLearnerIdentityRepository.getByIds(
    organization.id,
    organizationLearnersId,
  );

  if (organizationLearnerIdentities.length !== organizationLearnersId.length) {
    throw new UserNotAuthorizedToUpdatePasswordError(
      `User ${userId} cannot reset passwords of some students in organization ${organizationId}`,
      ORGANIZATION_LEARNER_DOES_NOT_BELONG_TO_ORGANIZATION_CODE,
    );
  }

  if (!organization.hasGarIdentityProvider) {
    organizationLearnerIdentities = await _generateUsernames({ organizationLearnerIdentities, userRepository });
  }

  const usersHaveAnUsername = organizationLearnerIdentities.every((student) => student.username);
  if (!usersHaveAnUsername) {
    throw new UserNotAuthorizedToUpdatePasswordError(
      `User ${userId} cannot reset passwords of some students in organization ${organizationId}`,
      ORGANIZATION_LEARNER_WITHOUT_USERNAME_CODE,
    );
  }

  const userIdWithPasswords = await _generateTemporaryPasswords({
    organizationLearnerIdentities,
    authenticationMethodRepository,
    cryptoService,
    passwordGenerator,
    userLoginRepository,
  });

  return _buildOrganizationLearnerPasswordResetDTOs({
    organizationLearnerIdentities,
    userIdWithPasswords,
  });
};

async function _generateUsernames({ organizationLearnerIdentities, userRepository }) {
  const learnersToProcess = organizationLearnerIdentities.filter((learner) => !learner.username);
  if (learnersToProcess.length === 0) return organizationLearnerIdentities;

  for (const learner of learnersToProcess) {
    learner.generateUsername();
  }

  const reservedUsernames = new Set();
  let pendingLearners = learnersToProcess;

  while (pendingLearners.length > 0) {
    const candidates = pendingLearners.map((l) => l.username);
    const takenInDb = await userRepository.findExistingUsernames(candidates);

    const conflicts = [];
    for (const learner of pendingLearners) {
      if (takenInDb.includes(learner.username) || reservedUsernames.has(learner.username)) {
        conflicts.push(learner);
      } else {
        reservedUsernames.add(learner.username);
      }
    }

    for (const conflictedLearner of conflicts) {
      conflictedLearner.username = null;
      conflictedLearner.generateUsername(() => generateCode(4, 'numeric'));
    }
    pendingLearners = conflicts;
  }

  const userRows = learnersToProcess.map((l) => ({ id: l.userId, username: l.username }));
  await userRepository.batchUpdateUsernames(userRows);

  return organizationLearnerIdentities;
}

async function _generateTemporaryPasswords({
  organizationLearnerIdentities,
  authenticationMethodRepository,
  cryptoService,
  passwordGenerator,
  userLoginRepository,
}) {
  const userIdWithPasswords = await _generateNewTemporaryPasswordForOrganizationLearnerIdentities({
    organizationLearnerIdentities,
    passwordGenerator,
    cryptoService,
  });
  await authenticationMethodRepository.batchUpsertPasswordThatShouldBeChanged({
    usersToUpdateWithNewPassword: userIdWithPasswords,
  });
  const userIds = userIdWithPasswords.map((userIdWithPasswords) => userIdWithPasswords.userId);
  await userLoginRepository.batchUnblock(userIds);

  return userIdWithPasswords;
}

async function _generateNewTemporaryPasswordForOrganizationLearnerIdentities({
  organizationLearnerIdentities,
  passwordGenerator,
  cryptoService,
}) {
  return await Promise.all(
    organizationLearnerIdentities.map(async ({ userId }) => {
      const generatedPassword = passwordGenerator.generateSimplePassword();
      const hashedPassword = await cryptoService.hashPassword(generatedPassword);

      return { userId, hashedPassword, generatedPassword };
    }),
  );
}

function _buildOrganizationLearnerPasswordResetDTOs({ organizationLearnerIdentities, userIdWithPasswords }) {
  const userIdWithPasswordsMap = new Map(
    userIdWithPasswords.map(({ userId, generatedPassword }) => [userId, generatedPassword]),
  );

  return organizationLearnerIdentities.map(
    ({ userId, division, firstName, lastName, username }) =>
      new OrganizationLearnerPasswordResetDTO({
        division,
        lastName,
        firstName,
        password: userIdWithPasswordsMap.get(userId),
        username,
      }),
  );
}
