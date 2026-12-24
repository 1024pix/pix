import { expect } from 'chai';

import { computeMaximumDurationInMs } from '../../../../../../src/certification/session-management/domain/services/maximum-duration-service.ts';

describe('Certification | Session-management | Unit | Domain | Services | maximum-duration-service', function () {
  describe('#computeMaximumDurationInMs', function () {
    [
      { assessmentDuration: 90, extraTimePercentage: null, expectedMinutes: 90 },
      { assessmentDuration: 90, extraTimePercentage: 0.5, expectedMinutes: 135 },
      { assessmentDuration: 105, extraTimePercentage: 0.33, expectedMinutes: 139.65 },
      { assessmentDuration: 0, extraTimePercentage: null, expectedMinutes: 105 },
      { assessmentDuration: null, extraTimePercentage: 0.2, expectedMinutes: 126 },
    ].forEach(({ assessmentDuration, extraTimePercentage, expectedMinutes }) => {
      it(`returns ${expectedMinutes} minutes when assessment duration is ${assessmentDuration} and extra time is ${extraTimePercentage}`, function () {
        const maximumDuration = computeMaximumDurationInMs({ assessmentDuration, extraTimePercentage });

        expect(maximumDuration).to.equal(expectedMinutes * 60 * 1000);
      });
    });
  });
});
