import { expect } from 'chai';

import { selectCalibratedChallenges } from '../../../../../../../src/certification/evaluation/domain/services/scoring/calibrated-challenge-service.js';
import { domainBuilder } from '../../../../../../tooling/domain-builder/domain-builder.js';
import { generateChallengeList } from '../../../../../shared/fixtures/challenges.js';

describe('Certification | Evaluation | Unit | Domain | Services | calibrated challenge service', function () {
  context('#selectCalibratedChallenges', function () {
    let challengeList;

    beforeEach(function () {
      challengeList = generateChallengeList({ length: 21 });
    });

    context('when there are no validated live alerts', function () {
      it('should return askedChallenges, allChallenges and challengeCalibrations', function () {
        // given
        const expectedAskedChallenges = challengeList.slice(1);
        const challengeCalibrations = _buildChallengeCalibrations(expectedAskedChallenges);

        // when
        const { allChallenges, askedChallengesWithoutLiveAlerts, challengeCalibrationsWithoutLiveAlerts } =
          selectCalibratedChallenges({
            calibratedChallenges: challengeList,
            challengeCalibrations,
            validatedLiveAlertChallengeIds: [],
          });

        // then
        expect(allChallenges).to.deep.equal(challengeList);
        expect(askedChallengesWithoutLiveAlerts).to.deep.equal(expectedAskedChallenges);
        expect(challengeCalibrationsWithoutLiveAlerts).to.deep.equal(challengeCalibrations);
      });
    });

    context('when there are validated live alerts', function () {
      it('should return asked challenges without live alerts, all challenges and challenge calibrations without live alerts', function () {
        // given
        const challengeCalibrations = _buildChallengeCalibrations(challengeList);
        const challengeWithValidatedLiveAlert = challengeList.at(-1);

        // when
        const { allChallenges, askedChallengesWithoutLiveAlerts, challengeCalibrationsWithoutLiveAlerts } =
          selectCalibratedChallenges({
            calibratedChallenges: challengeList,
            challengeCalibrations,
            validatedLiveAlertChallengeIds: [challengeWithValidatedLiveAlert.id],
          });

        // then
        expect(allChallenges).to.deep.equal(challengeList);
        expect(askedChallengesWithoutLiveAlerts).to.deep.equal(challengeList.slice(0, -1));
        expect(challengeCalibrationsWithoutLiveAlerts).to.deep.equal(challengeCalibrations.slice(0, -1));
      });
    });
  });
});

function _buildChallengeCalibrations(challenges) {
  return challenges.map(({ discriminant, difficulty, id }) =>
    domainBuilder.certification.evaluation.buildChallengeCalibration({
      id,
      discriminant,
      difficulty,
      certificationChallengeId: `certification-challenge-id-for-${id}`,
    }),
  );
}
