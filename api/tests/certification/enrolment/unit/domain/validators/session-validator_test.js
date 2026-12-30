import { expect } from 'chai';

import * as sessionValidator from '../../../../../../src/certification/enrolment/domain/validators/session-validator.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

const MISSING_VALUE = '';

describe('Unit | Domain | Validators | session-validator', function () {
  let session;

  beforeEach(function () {
    session = domainBuilder.certification.enrolment
      .sessionEnrolmentBuilder()
      .withParameters({
        address: '51 rue des lillas',
        room: 'Salle John Doe',
        date: '2000-10-20',
        time: '14:30',
        examiner: 'Mister T',
      })
      .build();
  });

  describe('#validateForMassSessionImport', function () {
    context('when validation is successful', function () {
      it('should not throw any error', function () {
        expect(() => sessionValidator.validateForMassSessionImport(session, 1)).to.not.throw();
      });
    });

    context('when session data validation fails', function () {
      context('on address attribute', function () {
        it('should reject with error when address is missing', function () {
          // given
          session.address = MISSING_VALUE;

          // when
          const report = sessionValidator.validateForMassSessionImport(session, 1);

          // then
          expect(report).to.deep.equal(['SESSION_ADDRESS_REQUIRED']);
        });
      });

      context('on room attribute', function () {
        it('should reject with error when room is missing', async function () {
          // given
          session.room = MISSING_VALUE;

          // when
          const report = sessionValidator.validateForMassSessionImport(session, 1);

          // then
          expect(report).to.deep.equal(['SESSION_ROOM_REQUIRED']);
        });
      });

      context('on date attribute', function () {
        it('should reject with error when date is missing', function () {
          // given
          session.date = MISSING_VALUE;

          // when
          const report = sessionValidator.validateForMassSessionImport(session, 1);

          // then
          expect(report).to.deep.equal(['SESSION_DATE_REQUIRED']);
        });

        it('should reject with error when date is not valid', function () {
          // given
          session.date = '2021-02';

          // when
          const report = sessionValidator.validateForMassSessionImport(session, 1);

          // then
          expect(report).to.deep.equal(['SESSION_DATE_NOT_VALID']);
        });
      });

      context('on time attribute', function () {
        it('should reject with error when time is an empty string', function () {
          // given
          session.time = '';

          // when
          const report = sessionValidator.validateForMassSessionImport(session, 1);

          // then
          expect(report).to.deep.equal(['SESSION_TIME_REQUIRED']);
        });

        it('should reject with error when time has a format different than HH:MM', function () {
          // given
          session.time = '14:23:30';

          // when
          const report = sessionValidator.validateForMassSessionImport(session, 1);

          // then
          expect(report).to.deep.equal(['SESSION_TIME_NOT_VALID']);
        });
      });

      context('on examiner attribute', function () {
        it('should reject with error when examiner is missing', function () {
          // given
          session.examiner = MISSING_VALUE;

          // when
          const report = sessionValidator.validateForMassSessionImport(session, 1);

          // then
          expect(report).to.deep.equal(['SESSION_EXAMINER_REQUIRED']);
        });
      });
    });
  });
});
