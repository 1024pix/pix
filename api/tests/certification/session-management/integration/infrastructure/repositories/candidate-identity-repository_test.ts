import { expect } from 'chai';
import type { Knex } from 'knex';

import type {
  CandidateIdentity,
  CandidateIdentityProps,
} from '../../../../../../src/certification/session-management/domain/models/CandidateIdentity.ts';
import * as candidateIdentityRepository from '../../../../../../src/certification/session-management/infrastructure/repositories/candidate-identity-repository.ts';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

type CertificationCourseRow = {
  id: number;
  firstName: string | null;
  lastName: string | null;
  birthdate: string | null;
  sex: string | null;
  birthplace: string | null;
  birthCountry: string | null;
  birthPostalCode: string | null;
  birthINSEECode: string | null;
  updatedAt: Date;
};

const knexConn = knex as Knex;
// domainBuilder.certification is inferred as `any` (builders import the domainBuilder index: circular inference).
const certificationDomainBuilder = domainBuilder.certification as {
  sessionManagement: {
    buildCandidateIdentity: (data?: Partial<CandidateIdentityProps>) => CandidateIdentity;
  };
};

describe('Certification | Session-management | Integration | Infrastructure | Repository | CandidateIdentity', function () {
  describe('#get', function () {
    it('should return the candidate identity of the certification course', async function () {
      // given
      const certificationCourse = databaseBuilder.factory.buildCertificationCourse({
        firstName: 'Buffy',
        lastName: 'Summers',
        birthdate: '1981-01-19',
        sex: 'F',
        birthplace: 'PARIS 10',
        birthCountry: 'FRANCE',
        birthPostalCode: '75010',
        birthINSEECode: null,
      });
      databaseBuilder.factory.buildCertificationCourse();
      await databaseBuilder.commit();

      // when
      const result = await candidateIdentityRepository.get({ certificationCourseId: certificationCourse.id });

      // then
      expect(result).to.deep.equal(
        certificationDomainBuilder.sessionManagement.buildCandidateIdentity({
          certificationCourseId: certificationCourse.id,
          firstName: 'Buffy',
          lastName: 'Summers',
          birthdate: '1981-01-19',
          sex: 'F',
          birthplace: 'PARIS 10',
          birthCountry: 'FRANCE',
          birthPostalCode: '75010',
          birthINSEECode: null,
        }),
      );
    });

    it('should return null when the certification course does not exist', async function () {
      // when
      const result = await candidateIdentityRepository.get({ certificationCourseId: 123456 });

      // then
      expect(result).to.equal(null);
    });
  });

  describe('#save', function () {
    it('should save the candidate identity of the certification course only', async function () {
      // given
      const oldDate = new Date('2020-01-01');
      const certificationCourse = databaseBuilder.factory.buildCertificationCourse({
        firstName: 'Buffy',
        lastName: 'Summers',
        birthdate: '1981-01-19',
        sex: 'F',
        birthplace: 'PARIS 10',
        birthCountry: 'FRANCE',
        birthPostalCode: '75010',
        birthINSEECode: null,
        updatedAt: oldDate,
      });
      const otherCertificationCourse = databaseBuilder.factory.buildCertificationCourse({
        firstName: 'Willow',
        lastName: 'Rosenberg',
        birthdate: '1981-12-01',
        sex: 'F',
        birthplace: 'PARIS 10',
        birthCountry: 'FRANCE',
        birthPostalCode: '75010',
        birthINSEECode: null,
        updatedAt: oldDate,
      });
      await databaseBuilder.commit();

      // when
      await candidateIdentityRepository.save({
        candidateIdentity: certificationDomainBuilder.sessionManagement.buildCandidateIdentity({
          certificationCourseId: certificationCourse.id,
          firstName: 'Faith',
          lastName: 'Lehane',
          birthdate: '1980-05-14',
          sex: 'M',
          birthplace: 'Sunnydale',
          birthCountry: 'ETATS-UNIS',
          birthPostalCode: null,
          birthINSEECode: '99404',
        }),
      });

      // then
      const savedCertificationCourse = await knexConn<CertificationCourseRow>('certification-courses')
        .select(
          'firstName',
          'lastName',
          'birthdate',
          'sex',
          'birthplace',
          'birthCountry',
          'birthPostalCode',
          'birthINSEECode',
          'updatedAt',
        )
        .where({ id: certificationCourse.id })
        .first();
      const { updatedAt, ...savedIdentity } = savedCertificationCourse!;
      expect(savedIdentity).to.deep.equal({
        firstName: 'Faith',
        lastName: 'Lehane',
        birthdate: '1980-05-14',
        sex: 'M',
        birthplace: 'Sunnydale',
        birthCountry: 'ETATS-UNIS',
        birthPostalCode: null,
        birthINSEECode: '99404',
      });
      expect(updatedAt).to.be.above(oldDate);

      const untouchedCertificationCourse = await knexConn<CertificationCourseRow>('certification-courses')
        .select('firstName', 'lastName', 'birthdate', 'updatedAt')
        .where({ id: otherCertificationCourse.id })
        .first();
      expect(untouchedCertificationCourse).to.deep.equal({
        firstName: 'Willow',
        lastName: 'Rosenberg',
        birthdate: '1981-12-01',
        updatedAt: oldDate,
      });
    });
  });
});
