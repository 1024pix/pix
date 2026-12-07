import { expect } from 'chai';
import sinon from 'sinon';

import { PlacesContract } from '../../../../../../src/organizational-entities/domain/organization-places/models/PlacesContract.js';
import { PlacesLot } from '../../../../../../src/organizational-entities/domain/organization-places/read-models/PlacesLot.js';

describe('Unit | Domain | Models | PlacesContract', function () {
  const now = new Date('2026-12-07');

  beforeEach(function () {
    sinon.useFakeTimers({ now, toFake: ['Date'] });
  });

  describe('#hasActiveLot', function () {
    it('returns true when at least one lot is active', function () {
      // given
      const expiredLot = new PlacesLot({
        id: 1,
        count: 10,
        activationDate: new Date('2025-01-01'),
        expirationDate: new Date('2025-12-31'),
        deletedAt: null,
      });
      const activeLot = new PlacesLot({
        id: 2,
        count: 20,
        activationDate: new Date('2026-01-01'),
        expirationDate: new Date('2027-08-31'),
        deletedAt: null,
      });

      // when
      const placesContract = new PlacesContract([expiredLot, activeLot]);

      // then
      expect(placesContract.hasActiveLot).to.be.true;
    });

    it('returns false when every lot is expired', function () {
      // given
      const expiredLot = new PlacesLot({
        id: 1,
        count: 10,
        activationDate: new Date('2025-01-01'),
        expirationDate: new Date('2025-12-31'),
        deletedAt: null,
      });

      // when
      const placesContract = new PlacesContract([expiredLot]);

      // then
      expect(placesContract.hasActiveLot).to.be.false;
    });

    it('returns false when the only lot has not started yet', function () {
      // given
      const pendingLot = new PlacesLot({
        id: 1,
        count: 10,
        activationDate: new Date('2027-01-01'),
        expirationDate: new Date('2027-12-31'),
        deletedAt: null,
      });

      // when
      const placesContract = new PlacesContract([pendingLot]);

      // then
      expect(placesContract.hasActiveLot).to.be.false;
    });

    it('returns false when the only lot has been deleted', function () {
      // given
      const deletedLot = new PlacesLot({
        id: 1,
        count: 10,
        activationDate: new Date('2026-01-01'),
        expirationDate: new Date('2027-08-31'),
        deletedAt: new Date('2026-06-01'),
      });

      // when
      const placesContract = new PlacesContract([deletedLot]);

      // then
      expect(placesContract.hasActiveLot).to.be.false;
    });

    it('returns false when there is no lot at all', function () {
      // when
      const placesContract = new PlacesContract([]);

      // then
      expect(placesContract.hasActiveLot).to.be.false;
    });
  });

  describe('#maxExpirationDate', function () {
    it('returns the latest expiration date among active lots', function () {
      // given
      const firstLot = new PlacesLot({
        id: 1,
        count: 10,
        activationDate: new Date('2026-01-01'),
        expirationDate: new Date('2027-06-30'),
        deletedAt: null,
      });
      const lastLot = new PlacesLot({
        id: 2,
        count: 20,
        activationDate: new Date('2026-03-01'),
        expirationDate: new Date('2027-08-31'),
        deletedAt: null,
      });

      // when
      const placesContract = new PlacesContract([firstLot, lastLot]);

      // then
      expect(placesContract.maxExpirationDate).to.deep.equal(new Date('2027-08-31'));
    });

    it('ignores expired lots', function () {
      // given
      const expiredLot = new PlacesLot({
        id: 1,
        count: 10,
        activationDate: new Date('2025-01-01'),
        expirationDate: new Date('2025-12-31'),
        deletedAt: null,
      });
      const activeLot = new PlacesLot({
        id: 2,
        count: 20,
        activationDate: new Date('2026-01-01'),
        expirationDate: new Date('2027-08-31'),
        deletedAt: null,
      });

      // when
      const placesContract = new PlacesContract([expiredLot, activeLot]);

      // then
      expect(placesContract.maxExpirationDate).to.deep.equal(new Date('2027-08-31'));
    });

    it('ignores pending lots', function () {
      // given
      const pendingLot = new PlacesLot({
        id: 1,
        count: 10,
        activationDate: new Date('2028-01-01'),
        expirationDate: new Date('2029-01-01'),
        deletedAt: null,
      });
      const activeLot = new PlacesLot({
        id: 2,
        count: 20,
        activationDate: new Date('2026-01-01'),
        expirationDate: new Date('2027-08-31'),
        deletedAt: null,
      });

      // when
      const placesContract = new PlacesContract([pendingLot, activeLot]);

      // then
      expect(placesContract.maxExpirationDate).to.deep.equal(new Date('2027-08-31'));
    });

    it('returns null when there is no active lot', function () {
      // given
      const expiredLot = new PlacesLot({
        id: 1,
        count: 10,
        activationDate: new Date('2025-01-01'),
        expirationDate: new Date('2025-12-31'),
        deletedAt: null,
      });

      // when
      const placesContract = new PlacesContract([expiredLot]);

      // then
      expect(placesContract.maxExpirationDate).to.be.null;
    });
  });

  describe('#isRunningOn', function () {
    it('returns true when the date is before the end of the contract', function () {
      // given
      const activeLot = new PlacesLot({
        id: 1,
        count: 10,
        activationDate: new Date('2026-01-01'),
        expirationDate: new Date('2027-08-31'),
        deletedAt: null,
      });

      // when
      const placesContract = new PlacesContract([activeLot]);

      // then
      expect(placesContract.isRunningOn('2027-06-01')).to.be.true;
    });

    it('returns true when the date is the last day of the contract', function () {
      // given
      const activeLot = new PlacesLot({
        id: 1,
        count: 10,
        activationDate: new Date('2026-01-01'),
        expirationDate: new Date('2027-08-31'),
        deletedAt: null,
      });

      // when
      const placesContract = new PlacesContract([activeLot]);

      // then
      expect(placesContract.isRunningOn('2027-08-31')).to.be.true;
    });

    it('returns false when there is no active lot', function () {
      // given
      const expiredLot = new PlacesLot({
        id: 1,
        count: 10,
        activationDate: new Date('2025-01-01'),
        expirationDate: new Date('2025-12-31'),
        deletedAt: null,
      });

      // when
      const placesContract = new PlacesContract([expiredLot]);

      // then
      expect(placesContract.isRunningOn('2026-12-31')).to.be.false;
    });
  });

  describe('#endsBefore', function () {
    it('returns true when the date is after the end of the contract', function () {
      // given
      const activeLot = new PlacesLot({
        id: 1,
        count: 10,
        activationDate: new Date('2026-01-01'),
        expirationDate: new Date('2027-08-31'),
        deletedAt: null,
      });

      // when
      const placesContract = new PlacesContract([activeLot]);

      // then
      expect(placesContract.endsBefore('2027-12-31')).to.be.true;
    });

    it('returns false when the date is the last day of the contract', function () {
      // given
      const activeLot = new PlacesLot({
        id: 1,
        count: 10,
        activationDate: new Date('2026-01-01'),
        expirationDate: new Date('2027-08-31'),
        deletedAt: null,
      });

      // when
      const placesContract = new PlacesContract([activeLot]);

      // then
      expect(placesContract.endsBefore('2027-08-31')).to.be.false;
    });

    it('returns false when there is no active lot', function () {
      // given
      const expiredLot = new PlacesLot({
        id: 1,
        count: 10,
        activationDate: new Date('2025-01-01'),
        expirationDate: new Date('2025-12-31'),
        deletedAt: null,
      });

      // when
      const placesContract = new PlacesContract([expiredLot]);

      // then
      expect(placesContract.endsBefore('2030-12-31')).to.be.false;
    });
  });
});
