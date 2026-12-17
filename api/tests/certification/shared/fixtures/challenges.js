import * as domainBuilder from '../../../tooling/domain-builder/factory/index.js';

export const generateChallengeList = ({ length }) =>
  Array.from({ length }, (_, index) =>
    domainBuilder.buildChallenge({
      id: `chall${index}`,
    }),
  );

export const generateAnswersForChallenges = ({ challenges }) =>
  challenges.map(({ id: challengeId }) =>
    domainBuilder.buildAnswer({
      challengeId,
    }),
  );
