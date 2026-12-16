import { expect } from 'chai';

import { PENDING_CERTIFICATION_RESULT_STATUS } from '../../../../../../src/certification/results/domain/constants.ts';
import { CleaCertifiedCandidate } from '../../../../../../src/certification/results/domain/read-models/CleaCertifiedCandidate.ts';
import * as cleaCertifiedCandidateRepository from '../../../../../../src/certification/results/infrastructure/repositories/clea-certified-candidate-repository.ts';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';

describe('Certification | Results | Integration | Infrastructure | Repository | clea-certified-candidate-repository', function () {
  describe('#findBySessionId', function () {
    it('returns the candidates of the session who acquired CléA', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      buildCleaResult({
        certificationCourseId: 1,
        sessionId,
        resultRecipientEmail: 'jean-mi@example.net',
        firstName: 'Jean-Mi',
        lastName: 'Mi',
        birthdate: '2001-02-07',
        birthplace: 'Paris',
        birthPostalCode: null,
        birthINSEECode: '75115',
        birthCountry: 'FRANCE',
        sex: 'M',
        startedAt: new Date('2020-02-01'),
      });
      buildCleaResult({
        certificationCourseId: 2,
        sessionId,
        resultRecipientEmail: 'marie@example.net',
        firstName: 'Marie',
        lastName: 'Ri',
        birthdate: '2001-02-04',
        birthplace: 'Fort-de-France',
        birthPostalCode: '97200',
        birthINSEECode: null,
        birthCountry: 'FRANCE',
        sex: 'F',
        startedAt: new Date('2020-02-02'),
      });
      await databaseBuilder.commit();

      // when
      const cleaCertifiedCandidates = await cleaCertifiedCandidateRepository.findBySessionId({ sessionId });

      // then
      expect(cleaCertifiedCandidates).to.deep.equal([
        new CleaCertifiedCandidate({
          firstName: 'Jean-Mi',
          lastName: 'Mi',
          resultRecipientEmail: 'jean-mi@example.net',
          birthdate: '2001-02-07',
          birthplace: 'Paris',
          birthPostalCode: null,
          birthINSEECode: '75115',
          birthCountry: 'FRANCE',
          sex: 'M',
          startedAt: new Date('2020-02-01'),
        }),
        new CleaCertifiedCandidate({
          firstName: 'Marie',
          lastName: 'Ri',
          resultRecipientEmail: 'marie@example.net',
          birthdate: '2001-02-04',
          birthplace: 'Fort-de-France',
          birthPostalCode: '97200',
          birthINSEECode: null,
          birthCountry: 'FRANCE',
          sex: 'F',
          startedAt: new Date('2020-02-02'),
        }),
      ]);
    });

    it('ignores results without acquired CléA, pending results and results of other sessions', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      const anotherSessionId = databaseBuilder.factory.buildSession().id;
      buildCleaResult({ certificationCourseId: 1, sessionId, firstName: 'Expected' });
      buildCleaResult({ certificationCourseId: 2, sessionId, hasAcquiredClea: false });
      buildCleaResult({ certificationCourseId: 3, sessionId, framework: Frameworks.CORE, hasAcquiredClea: null });
      buildCleaResult({
        certificationCourseId: 4,
        sessionId,
        status: PENDING_CERTIFICATION_RESULT_STATUS,
        hasAcquiredClea: null,
      });
      buildCleaResult({ certificationCourseId: 5, sessionId: anotherSessionId });
      await databaseBuilder.commit();

      // when
      const cleaCertifiedCandidates = await cleaCertifiedCandidateRepository.findBySessionId({ sessionId });

      // then
      expect(cleaCertifiedCandidates.map(({ firstName }) => firstName)).to.deep.equal(['Expected']);
    });

    it('returns a null result recipient email when the certification course has no candidate', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      buildCleaResult({ certificationCourseId: 1, sessionId, withCandidate: false });
      await databaseBuilder.commit();

      // when
      const cleaCertifiedCandidates = await cleaCertifiedCandidateRepository.findBySessionId({ sessionId });

      // then
      expect(cleaCertifiedCandidates.map(({ resultRecipientEmail }) => resultRecipientEmail)).to.deep.equal([null]);
    });

    it('returns an empty array when nobody acquired CléA in the session', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      buildCleaResult({ certificationCourseId: 1, sessionId, hasAcquiredClea: false });
      await databaseBuilder.commit();

      // when
      const cleaCertifiedCandidates = await cleaCertifiedCandidateRepository.findBySessionId({ sessionId });

      // then
      expect(cleaCertifiedCandidates).to.deep.equal([]);
    });
  });
});

function buildCleaResult({
  certificationCourseId,
  sessionId,
  resultRecipientEmail = 'recipient@example.net',
  firstName = 'Jeanne',
  lastName = 'Dupont',
  birthdate = '1990-01-01',
  birthplace = 'Lyon',
  birthPostalCode = '69001',
  birthINSEECode = '69381',
  birthCountry = 'FRANCE',
  sex = 'F',
  startedAt = new Date('2020-01-01'),
  framework = Frameworks.CLEA,
  status = 'validated',
  hasAcquiredClea = true,
  withCandidate = true,
}: {
  certificationCourseId: number;
  sessionId: number;
  resultRecipientEmail?: string;
  firstName?: string;
  lastName?: string;
  birthdate?: string;
  birthplace?: string;
  birthPostalCode?: string | null;
  birthINSEECode?: string | null;
  birthCountry?: string;
  sex?: string;
  startedAt?: Date;
  framework?: string;
  status?: string;
  hasAcquiredClea?: boolean | null;
  withCandidate?: boolean;
}) {
  const userId = databaseBuilder.factory.buildUser().id;
  const candidateId = withCandidate
    ? databaseBuilder.factory.buildCertificationCandidate({ sessionId, userId, resultRecipientEmail }).id
    : null;
  databaseBuilder.factory.buildCertificationCourse({ id: certificationCourseId, sessionId, userId, candidateId });
  const certificationResultId = databaseBuilder.factory.buildCertificationResult({
    id: `20000002-2002-2002-2002-20000000000${certificationCourseId}`,
    firstName,
    lastName,
    birthdate,
    birthplace,
    birthPostalCode,
    birthINSEECode,
    birthCountry,
    sex,
    startedAt,
    framework,
    status,
    hasAcquiredClea,
  }).id;
  databaseBuilder.factory.buildUserCertificationResult({
    userId,
    sessionId,
    certificationCourseId,
    certificationResultId,
  });
}
