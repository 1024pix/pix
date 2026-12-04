import { expect } from 'chai';

import { CreditsLotValidityPeriod } from '../../../../../../src/organizational-entities/domain/credits/models/CreditsLotValidityPeriod.js';
import { DomainError } from '../../../../../../src/shared/domain/errors.js';
import { catchErrSync } from '../../../../../tooling/test-utils/error.ts';

describe('Unit | Organizational Entities | Domain | Credits | Models | CreditsLotValidityPeriod', function () {
  context('validation', function () {
    it('throws a Domain Error if activation date is after expiration date', function () {
      // when
      const error = catchErrSync(
        () =>
          new CreditsLotValidityPeriod({
            activationDate: new Date('2026-01-01'),
            expirationDate: new Date('2025-01-01'),
          }),
      )();

      // then
      expect(error).to.be.instanceOf(DomainError);
      expect(error.message).to.equal('Activation date must be before expiration date');
    });

    it('returns PENDING when activation date is in the future', function () {
      // given
      const now = new Date('2026-01-01');
      const validityPeriod = new CreditsLotValidityPeriod({
        activationDate: new Date('2027-01-01'),
        expirationDate: new Date('2027-12-31'),
      });

      // then
      expect(validityPeriod.statusAt(now)).to.equal('PENDING');
    });

    it('returns EXPIRED when expiration date is in the past', function () {
      // given
      const now = new Date('2026-01-01');
      const validityPeriod = new CreditsLotValidityPeriod({
        activationDate: new Date('2025-01-01'),
        expirationDate: new Date('2025-12-31'),
      });

      // then
      expect(validityPeriod.statusAt(now)).to.equal('EXPIRED');
    });
  });
  context('#statusAt', function () {
    it('returns ACTIVE when now is between activation and expiration dates', function () {
      // given
      const now = new Date('2026-01-01');
      const validityPeriod = new CreditsLotValidityPeriod({
        activationDate: new Date('2025-01-01'),
        expirationDate: new Date('2027-01-01'),
      });

      // then
      expect(validityPeriod.statusAt(now)).to.equal('ACTIVE');
    });

    it('returns PENDING when activation date is in the future', function () {
      // given
      const now = new Date('2026-01-01');
      const validityPeriod = new CreditsLotValidityPeriod({
        activationDate: new Date('2027-01-01'),
        expirationDate: new Date('2027-12-31'),
      });

      // then
      expect(validityPeriod.statusAt(now)).to.equal('PENDING');
    });

    it('returns EXPIRED when expiration date is in the past', function () {
      // given
      const now = new Date('2026-01-01');
      const validityPeriod = new CreditsLotValidityPeriod({
        activationDate: new Date('2025-01-01'),
        expirationDate: new Date('2025-12-31'),
      });

      // then
      expect(validityPeriod.statusAt(now)).to.equal('EXPIRED');
    });
  });
});
