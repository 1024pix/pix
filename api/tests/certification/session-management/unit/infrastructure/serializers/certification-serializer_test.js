import { expect } from 'chai';

import * as serializer from '../../../../../../src/certification/session-management/infrastructure/serializers/certification-serializer.js';
import { WrongDateFormatError } from '../../../../../../src/shared/domain/errors.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

describe('Unit | Serializer | JSONAPI | certification-serializer', function () {
  describe('#deserializeCertificationCandidateModificationCommand', function () {
    it('should return an error if date is in wrong format', function () {
      // given
      const payload = {
        data: {
          type: 'certifications',
          id: 1,
          attributes: {
            'first-name': 'Freezer',
            'last-name': 'The all mighty',
            birthplace: 'Namek',
            birthdate: '2015-32-12',
          },
        },
      };

      // when
      const promise = serializer.deserializeCertificationCandidateModificationCommand(payload);

      // then
      return promise.catch(() => {
        expect(promise).to.be.rejectedWith(WrongDateFormatError);
      });
    });

    it('should deserialize only modifiable fields', async function () {
      // given
      const payload = {
        data: {
          type: 'certifications',
          id: 1,
          attributes: {
            'first-name': 'Freezer',
            'last-name': 'The all mighty',
            birthplace: 'Namek',
            birthdate: '1989-10-24',
            unmodifiablefield: 'unmodifiable field',
            sex: 'm',
            'birth-country': 'FRANCE',
            'birth-insee-code': '99100',
            'birth-postal-code': '75001',
          },
        },
      };
      const certificationCourseId = 14;
      const userId = 16;

      // when

      const command = await serializer.deserializeCertificationCandidateModificationCommand(
        payload,
        certificationCourseId,
        userId,
      );

      // then
      expect(command).to.deep.equal({
        firstName: 'Freezer',
        lastName: 'The all mighty',
        birthplace: 'Namek',
        birthdate: '1989-10-24',
        certificationCourseId: 14,
        userId: 16,
        sex: 'm',
        birthCountry: 'FRANCE',
        birthINSEECode: '99100',
        birthPostalCode: '75001',
      });
    });
  });

  describe('#serializeFromCandidateIdentity', function () {
    const jsonCertification = {
      data: {
        type: 'certifications',
        id: '1',
        attributes: {
          'first-name': 'Freezer',
          'last-name': 'The all mighty',
          birthplace: 'Namek',
          birthdate: '1989-10-24',
          sex: 'M',
          'birth-insee-code': '99100',
          'birth-postal-code': '75001',
          'birth-country': 'FRANCE',
        },
      },
    };

    const candidateIdentity = domainBuilder.certification.sessionManagement.buildCandidateIdentity({
      certificationCourseId: 1,
      firstName: 'Freezer',
      lastName: 'The all mighty',
      birthplace: 'Namek',
      birthdate: '1989-10-24',
      sex: 'M',
      birthINSEECode: '99100',
      birthPostalCode: '75001',
      birthCountry: 'FRANCE',
    });

    it('should serialize', function () {
      // when
      const serializedCertification = serializer.serializeFromCandidateIdentity(candidateIdentity);
      // then
      expect(serializedCertification).to.deep.equal(jsonCertification);
    });
  });
});
