import { random } from '../../../shared/infrastructure/utils/random.js';
import type { Challenge } from '../models/Challenge.ts';

function getChallengePicker(probabilityToPickChallenge: number) {
  return ({ possibleChallenges }: { possibleChallenges: Challenge[] }): Challenge => {
    const challengeIndex = random.binaryTreeRandom(probabilityToPickChallenge, possibleChallenges.length) as number;

    return possibleChallenges[challengeIndex];
  };
}

const pickChallengeService = {
  getChallengePicker,
};

export default pickChallengeService;
