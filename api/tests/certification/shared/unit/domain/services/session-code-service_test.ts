import { expect } from 'chai';

import * as sessionCodeService from '../../../../../../src/certification/shared/domain/services/session-code-service.ts';

describe('Certification | Shared | Unit | Domain | Services | session-code-service', function () {
  describe('#generateSessionCode', function () {
    it('should return a non ambiguous session code with 4 random capital letters and 2 random numbers', function () {
      // when
      const result = sessionCodeService.generateSessionCode();

      // then
      expect(result).to.match(/^[BCDFGHJKMPQRTVWXY]{4}[2346789]{2}$/);
    });
  });

  describe('#generateInvigilatorPassword', function () {
    it('should return a 6 characters password made of non ambiguous characters', function () {
      // when
      const result = sessionCodeService.generateInvigilatorPassword();

      // then
      expect(result).to.match(/^[23456789abcdefghjkmpqrstuvwxyABCDEFGHJKMPQRSTUVWXY!*?]{6}$/);
    });
  });
});
