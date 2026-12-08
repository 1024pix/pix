import { expect } from 'chai';

import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { CertificationCourse } from '../../../../../../src/certification/shared/domain/models/CertificationCourse.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { generateChallengeList } from '../../../fixtures/challenges.js';

describe('Unit | Domain | Models | CertificationCourse', function () {
  describe('#getNumberOfChallenges', function () {
    describe('when certification course is version 3', function () {
      it('should return the number of challenges defined when created', function () {
        // given
        const numberOfChallenges = 5;
        const certificationCourse = domainBuilder.buildCertificationCourse({
          version: AlgorithmEngineVersion.V3,
          numberOfChallenges,
        });

        // when
        const computedNumberOfChallenges = certificationCourse.getNumberOfChallenges();

        // then
        expect(computedNumberOfChallenges).to.equal(numberOfChallenges);
      });
    });

    describe('when certification course is version 2', function () {
      it('should return the number of challenges based on the challenges length', function () {
        // given
        const numberOfChallenges = 5;
        const challenges = generateChallengeList({ length: numberOfChallenges });
        const certificationCourse = domainBuilder.buildCertificationCourse({
          version: AlgorithmEngineVersion.V2,
          challenges,
        });

        // when
        const computedNumberOfChallenges = certificationCourse.getNumberOfChallenges();

        // then
        expect(computedNumberOfChallenges).to.equal(numberOfChallenges);
      });
    });
  });

  describe('#isLanguageAvailableForV3Certification', function () {
    it('should be true if user language is available for certification', function () {
      // given
      const user = domainBuilder.buildUser({
        lang: 'fr',
      });

      // when
      const isAvailable = CertificationCourse.isLanguageAvailableForV3Certification(user.lang);

      //then
      expect(isAvailable).to.be.true;
    });

    it('should be false if user language is NOT available for certification', function () {
      // given
      const user = domainBuilder.buildUser({
        lang: 'nl',
      });

      // when
      const isAvailable = CertificationCourse.isLanguageAvailableForV3Certification(user.lang);

      //then
      expect(isAvailable).to.be.false;
    });

    it('should be true for english', function () {
      // when
      const isAvailable = CertificationCourse.isLanguageAvailableForV3Certification('en');

      // then
      expect(isAvailable).to.be.true;
    });
  });
});
