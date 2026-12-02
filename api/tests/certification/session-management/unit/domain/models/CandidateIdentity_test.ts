import { expect } from 'chai';

import type {
  CandidateIdentity,
  CandidateIdentityProps,
  IdentityCorrection,
} from '../../../../../../src/certification/session-management/domain/models/CandidateIdentity.ts';
import { EntityValidationError } from '../../../../../../src/shared/domain/errors.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErrSync } from '../../../../../tooling/test-utils/error.js';

// domainBuilder.certification is inferred as `any` (builders import the domainBuilder index: circular inference).
const certificationDomainBuilder = domainBuilder.certification as {
  sessionManagement: {
    buildCandidateIdentity: (data?: Partial<CandidateIdentityProps>) => CandidateIdentity;
  };
};
const { buildCandidateIdentity } = certificationDomainBuilder.sessionManagement;

describe('Certification | Session-management | Unit | Domain | Models | CandidateIdentity', function () {
  const validCorrection: IdentityCorrection = {
    firstName: 'Faith',
    lastName: 'Lehane',
    birthdate: '1980-05-14',
    sex: 'F',
    birthCountry: 'FRANCE',
    birthCity: 'PARIS 10',
    birthPostalCode: '75010',
    birthINSEECode: null,
  };

  function correctAndCatch(candidateIdentity: CandidateIdentity, correction: Partial<IdentityCorrection>) {
    return catchErrSync(() =>
      candidateIdentity.correct({ ...validCorrection, ...correction }),
    )() as EntityValidationError;
  }

  describe('#constructor', function () {
    it('should not validate the identity', function () {
      // when / then
      expect(() => buildCandidateIdentity({ firstName: null, birthdate: 'invalid' })).not.to.throw();
    });
  });

  describe('#correct', function () {
    it('should correct the whole identity', function () {
      // given
      const candidateIdentity = buildCandidateIdentity({
        certificationCourseId: 123,
        firstName: 'Buffy',
        lastName: 'Summers',
        birthdate: '1981-01-19',
        sex: 'M',
        birthplace: 'Sunnydale',
        birthCountry: 'ETATS-UNIS',
        birthPostalCode: null,
        birthINSEECode: '99404',
      });

      // when
      candidateIdentity.correct({ ...validCorrection, firstName: '  Marie   Claire ', lastName: ' De  Montmirail ' });

      // then
      expect(candidateIdentity).to.deep.equal(
        buildCandidateIdentity({
          certificationCourseId: 123,
          firstName: 'Marie Claire',
          lastName: 'De Montmirail',
          birthdate: '1980-05-14',
          sex: 'F',
          birthplace: 'PARIS 10',
          birthCountry: 'FRANCE',
          birthPostalCode: '75010',
          birthINSEECode: null,
        }),
      );
    });

    [null, undefined, ''].forEach((emptySex) => {
      it(`should accept an empty sex (old certifications had none): "${emptySex}"`, function () {
        // given
        const candidateIdentity = buildCandidateIdentity();

        // when / then
        expect(() => candidateIdentity.correct({ ...validCorrection, sex: emptySex })).not.to.throw();
      });
    });

    [null, undefined, '', '   '].forEach((invalidFirstName) => {
      it(`should throw if first name is invalid: "${invalidFirstName}"`, function () {
        // when
        const error = correctAndCatch(buildCandidateIdentity(), { firstName: invalidFirstName });

        // then
        expect(error).to.be.instanceOf(EntityValidationError);
        expect(error.invalidAttributes).to.deep.equal([
          { attribute: 'firstName', message: "Candidate's first name must not be blank or empty" },
        ]);
      });
    });

    [null, undefined, '', '   '].forEach((invalidLastName) => {
      it(`should throw if last name is invalid: "${invalidLastName}"`, function () {
        // when
        const error = correctAndCatch(buildCandidateIdentity(), { lastName: invalidLastName });

        // then
        expect(error).to.be.instanceOf(EntityValidationError);
        expect(error.invalidAttributes).to.deep.equal([
          { attribute: 'lastName', message: "Candidate's last name must not be blank or empty" },
        ]);
      });
    });

    ['2000-13-01', '2001-02-29', '1900-01-01', '1850-06-12', null, undefined, '', 'invalid'].forEach(
      (invalidBirthdate) => {
        it(`should throw if birthdate is invalid: "${invalidBirthdate}"`, function () {
          // when
          const error = correctAndCatch(buildCandidateIdentity(), { birthdate: invalidBirthdate });

          // then
          expect(error).to.be.instanceOf(EntityValidationError);
          expect(error.invalidAttributes).to.deep.equal([
            { attribute: 'birthdate', message: "Candidate's birthdate must be a valid date" },
          ]);
        });
      },
    );

    it('should throw if sex is neither M nor F', function () {
      // when
      const error = correctAndCatch(buildCandidateIdentity(), { sex: 'X' });

      // then
      expect(error).to.be.instanceOf(EntityValidationError);
      expect(error.invalidAttributes).to.deep.equal([{ attribute: 'sex', message: "Candidate's sex must be M or F" }]);
    });

    it('should report every invalid attribute at once', function () {
      // when
      const error = correctAndCatch(buildCandidateIdentity(), { firstName: '', sex: 'X' });

      // then
      expect(error).to.be.instanceOf(EntityValidationError);
      expect(error.invalidAttributes).to.deep.equal([
        { attribute: 'firstName', message: "Candidate's first name must not be blank or empty" },
        { attribute: 'sex', message: "Candidate's sex must be M or F" },
      ]);
    });
  });
});
