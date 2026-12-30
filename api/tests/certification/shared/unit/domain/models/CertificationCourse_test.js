import { expect } from 'chai';

import { CertificationCourse } from '../../../../../../src/certification/shared/domain/models/CertificationCourse.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

describe('Unit | Domain | Models | CertificationCourse', function () {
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
