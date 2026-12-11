import { expect } from 'chai';

import {
  CERTIFICATION_RESULT_STATUSES,
  PENDING_CERTIFICATION_RESULT_STATUS,
} from '../../../../../../src/certification/results/domain/constants.ts';
import { CertificationResultForCsv } from '../../../../../../src/certification/results/domain/read-models/CertificationResultForCsv.ts';
import * as certificationResultForCsvRepository from '../../../../../../src/certification/results/infrastructure/repositories/certification-result-for-csv-repository.ts';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';
import { AutoJuryCommentKeys } from '../../../../../../src/certification/shared/domain/models/JuryComment.js';
import type { Framework } from '../../../../../../src/certification/shared/domain/types.ts';
import { databaseBuilder } from '../../../../../tooling/databases.js';

describe('Certification | Results | Integration | Infrastructure | Repository | Certification Result For Csv', function () {
  describe('#findBySessionAndResultRecipient', function () {
    it('returns all certification results for given session and result recipient email', async function () {
      // given
      const resultRecipientEmail = 'lepatron@example.net';
      const sessionId = databaseBuilder.factory.buildSession().id;
      const anotherSessionId = databaseBuilder.factory.buildSession().id;
      databaseBuilder.factory.learningContent.buildCompetence({ id: 'competenceABC123', index: '1.1', origin: 'Pix' });
      databaseBuilder.factory.learningContent.buildCompetence({ id: 'competenceDEF456', index: '2.2', origin: 'Pix' });
      const expectedResultData1 = buildCertificationResultForSessionAndResultRecipient(
        1,
        Frameworks.CORE,
        sessionId,
        resultRecipientEmail,
      );
      buildCertificationResultForSessionAndResultRecipient(2, Frameworks.CORE, anotherSessionId, resultRecipientEmail); // noise
      buildCertificationResultForSessionAndResultRecipient(3, Frameworks.CORE, sessionId, 'someoneelse@example.net'); // noise
      const expectedResultData2 = buildCertificationResultForSessionAndResultRecipient(
        4,
        Frameworks.CLEA,
        sessionId,
        resultRecipientEmail,
      );
      const expectedResultData3 = buildCertificationResultForSessionAndResultRecipient(
        5,
        Frameworks.DROIT,
        sessionId,
        resultRecipientEmail,
      );
      await databaseBuilder.commit();

      // when
      const certificationResults = await certificationResultForCsvRepository.findBySessionAndResultRecipient({
        sessionId,
        resultRecipientEmail,
      });

      // then
      expect(certificationResults).to.deep.equal([
        new CertificationResultForCsv(expectedResultData1),
        new CertificationResultForCsv(expectedResultData2),
        new CertificationResultForCsv(expectedResultData3),
      ]);
    });

    it('ignores pending certification results', async function () {
      // given
      const resultRecipientEmail = 'lepatron@example.net';
      const sessionId = databaseBuilder.factory.buildSession().id;
      databaseBuilder.factory.learningContent.buildCompetence({ id: 'competenceABC123', index: '1.1', origin: 'Pix' });
      databaseBuilder.factory.learningContent.buildCompetence({ id: 'competenceDEF456', index: '2.2', origin: 'Pix' });
      const expectedResultData = buildCertificationResultForSessionAndResultRecipient(
        1,
        Frameworks.CORE,
        sessionId,
        resultRecipientEmail,
      );
      buildCertificationResultForSessionAndResultRecipient(2, Frameworks.CORE, sessionId, resultRecipientEmail, true);
      await databaseBuilder.commit();

      // when
      const certificationResults = await certificationResultForCsvRepository.findBySessionAndResultRecipient({
        sessionId,
        resultRecipientEmail,
      });

      // then
      expect(certificationResults).to.deep.equal([new CertificationResultForCsv(expectedResultData)]);
    });

    it('returns an empty array if no certification found for given session and result recipient email', async function () {
      // given
      const resultRecipientEmail = 'lepatron@example.net';
      const sessionId = databaseBuilder.factory.buildSession().id;
      const anotherSessionId = databaseBuilder.factory.buildSession().id;
      databaseBuilder.factory.learningContent.buildCompetence({ id: 'competenceABC123', index: '1.1', origin: 'Pix' });
      databaseBuilder.factory.learningContent.buildCompetence({ id: 'competenceDEF456', index: '2.2', origin: 'Pix' });
      buildCertificationResultForSessionAndResultRecipient(2, Frameworks.CORE, anotherSessionId, resultRecipientEmail);
      buildCertificationResultForSessionAndResultRecipient(3, Frameworks.CORE, sessionId, 'someoneelse@example.net');
      await databaseBuilder.commit();

      // when
      const certificationResults = await certificationResultForCsvRepository.findBySessionAndResultRecipient({
        sessionId,
        resultRecipientEmail,
      });

      // then
      expect(certificationResults).to.deep.equal([]);
    });
  });

  describe('#findBySession', function () {
    it('returns all certification results for given session', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      const anotherSessionId = databaseBuilder.factory.buildSession().id;
      databaseBuilder.factory.learningContent.buildCompetence({ id: 'competenceABC123', index: '1.1', origin: 'Pix' });
      databaseBuilder.factory.learningContent.buildCompetence({ id: 'competenceDEF456', index: '2.2', origin: 'Pix' });
      const expectedResultData1 = buildCertificationResultForSession(1, Frameworks.CORE, sessionId);
      buildCertificationResultForSession(2, Frameworks.CORE, anotherSessionId); // noise
      const expectedResultData2 = buildCertificationResultForSession(3, Frameworks.CLEA, sessionId);
      const expectedResultData3 = buildCertificationResultForSession(4, Frameworks.DROIT, sessionId);
      await databaseBuilder.commit();

      // when
      const certificationResults = await certificationResultForCsvRepository.findBySession({
        sessionId,
      });

      // then
      expect(certificationResults).to.deep.equal([
        new CertificationResultForCsv(expectedResultData1),
        new CertificationResultForCsv(expectedResultData2),
        new CertificationResultForCsv(expectedResultData3),
      ]);
    });

    it('ignores pending certification results', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      databaseBuilder.factory.learningContent.buildCompetence({ id: 'competenceABC123', index: '1.1', origin: 'Pix' });
      databaseBuilder.factory.learningContent.buildCompetence({ id: 'competenceDEF456', index: '2.2', origin: 'Pix' });
      const expectedResultData = buildCertificationResultForSession(1, Frameworks.CORE, sessionId);
      buildCertificationResultForSession(2, Frameworks.CORE, sessionId, true);
      await databaseBuilder.commit();

      // when
      const certificationResults = await certificationResultForCsvRepository.findBySession({ sessionId });

      // then
      expect(certificationResults).to.deep.equal([new CertificationResultForCsv(expectedResultData)]);
    });

    it('returns an empty array if no certification found for given session', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      databaseBuilder.factory.learningContent.buildCompetence({ id: 'competenceABC123', index: '1.1', origin: 'Pix' });
      databaseBuilder.factory.learningContent.buildCompetence({ id: 'competenceDEF456', index: '2.2', origin: 'Pix' });
      buildCertificationResultForSession(1, Frameworks.CORE, sessionId);
      await databaseBuilder.commit();

      // when
      const certificationResults = await certificationResultForCsvRepository.findBySession({
        sessionId: 7777777,
      });

      // then
      expect(certificationResults).to.deep.equal([]);
    });
  });

  it('returns birthCountry as birthplace when there is no course birthplace', async function () {
    // given
    const sessionId = databaseBuilder.factory.buildSession().id;
    const userId = databaseBuilder.factory.buildUser().id;
    const certificationCourseId = databaseBuilder.factory.buildCertificationCourse({ sessionId, userId }).id;
    const certificationResultId = databaseBuilder.factory.buildCertificationResult({
      birthplace: null,
      birthCountry: 'FRANCE',
      competenceMarks: null,
    }).id;
    databaseBuilder.factory.buildUserCertificationResult({
      userId,
      sessionId,
      certificationCourseId,
      certificationResultId,
    });
    await databaseBuilder.commit();

    // when
    const [certificationResult] = await certificationResultForCsvRepository.findBySession({ sessionId });

    // then
    expect(certificationResult.birthplace).to.equal('FRANCE');
  });

  it('returns the V2 complementary certification with its badge label', async function () {
    // given
    const sessionId = databaseBuilder.factory.buildSession().id;
    const userId = databaseBuilder.factory.buildUser().id;
    const certificationCourseId = databaseBuilder.factory.buildCertificationCourse({ sessionId, userId }).id;
    const complementaryCertificationBadgeId = databaseBuilder.factory.buildComplementaryCertificationBadge({
      label: 'Pix+ Droit Expert',
    }).id;
    const certificationResultId = databaseBuilder.factory.buildCertificationResult({
      algorithmEngineVersion: AlgorithmEngineVersion.V2,
      framework: Frameworks.DROIT,
      v2ComplementaryVoletPixBadgeId: complementaryCertificationBadgeId,
      v2ComplementaryVoletPixAcquired: true,
      competenceMarks: null,
    }).id;
    databaseBuilder.factory.buildUserCertificationResult({
      userId,
      sessionId,
      certificationCourseId,
      certificationResultId,
    });
    await databaseBuilder.commit();

    // when
    const [certificationResult] = await certificationResultForCsvRepository.findBySession({ sessionId });

    // then
    expect(certificationResult.v2ComplementaryCertification).to.deep.equal({
      label: 'Pix+ Droit Expert',
      acquired: true,
    });
  });

  describe('#findMostRecentByLearners', function () {
    beforeEach(function () {
      databaseBuilder.factory.buildOrganizationLearner({ id: 10 });
      databaseBuilder.factory.buildOrganizationLearner({ id: 20 });
      databaseBuilder.factory.buildOrganizationLearner({ id: 30 });
      databaseBuilder.factory.buildOrganizationLearner({ id: 40 });
      databaseBuilder.factory.buildOrganizationLearner({ id: 50 });
      return databaseBuilder.commit();
    });

    it('returns the certification result for the most recent certification of each learner, ordered by last name and first name', async function () {
      // given
      databaseBuilder.factory.learningContent.buildCompetence({ id: 'competenceABC123', index: '1.1', origin: 'Pix' });
      databaseBuilder.factory.learningContent.buildCompetence({ id: 'competenceDEF456', index: '2.2', origin: 'Pix' });
      const expectedResultData1 = buildCertificationResultForLearner(
        1,
        Frameworks.CORE,
        10,
        'z',
        'z',
        new Date('2026-01-01'),
      );
      buildCertificationResultForLearner(2, Frameworks.CORE, 10, 'z', 'z', new Date('2025-12-31'));
      buildCertificationResultForLearner(3, Frameworks.CLEA, 20, 'a', 'a', new Date('2026-02-10'));
      const expectedResultData2 = buildCertificationResultForLearner(4, Frameworks.CLEA, 20, 'a', 'a', new Date());
      const expectedResultData3 = buildCertificationResultForLearner(
        5,
        Frameworks.DROIT,
        40,
        'b',
        'a',
        new Date('2025-12-31'),
      );

      await databaseBuilder.commit();

      // when
      const certificationResults = await certificationResultForCsvRepository.findMostRecentByLearners({
        learnerIds: [10, 20, 40],
      });

      // then
      expect(certificationResults).to.deep.equal([
        new CertificationResultForCsv(expectedResultData2),
        new CertificationResultForCsv(expectedResultData3),
        new CertificationResultForCsv(expectedResultData1),
      ]);
    });

    it('returns the most recent published certification result of a learner, ignoring a more recent pending one', async function () {
      // given
      databaseBuilder.factory.learningContent.buildCompetence({ id: 'competenceABC123', index: '1.1', origin: 'Pix' });
      databaseBuilder.factory.learningContent.buildCompetence({ id: 'competenceDEF456', index: '2.2', origin: 'Pix' });
      const expectedResultData = buildCertificationResultForLearner(
        1,
        Frameworks.CORE,
        10,
        'a',
        'a',
        new Date('2025-12-31'),
      );
      buildCertificationResultForLearner(2, Frameworks.CORE, 10, 'a', 'a', new Date('2026-06-01'), true);
      await databaseBuilder.commit();

      // when
      const certificationResults = await certificationResultForCsvRepository.findMostRecentByLearners({
        learnerIds: [10],
      });

      // then
      expect(certificationResults).to.deep.equal([new CertificationResultForCsv(expectedResultData)]);
    });

    it('returns an empty array if no certification found for given learners', async function () {
      // given
      databaseBuilder.factory.learningContent.buildCompetence({ id: 'competenceABC123', index: '1.1', origin: 'Pix' });
      databaseBuilder.factory.learningContent.buildCompetence({ id: 'competenceDEF456', index: '2.2', origin: 'Pix' });
      buildCertificationResultForLearner(1, Frameworks.CORE, 10, 'a', 'a', new Date());
      buildCertificationResultForLearner(2, Frameworks.CORE, null, null, null, new Date());
      await databaseBuilder.commit();

      // when
      const certificationResults = await certificationResultForCsvRepository.findMostRecentByLearners({
        learnerIds: [20, 30],
      });

      // then
      expect(certificationResults).to.deep.equal([]);
    });
  });
});

function buildCertificationResultForSessionAndResultRecipient(
  certificationCourseId: number,
  framework: Framework,
  sessionId: number,
  resultRecipientEmail: string,
  isPending = false,
) {
  return buildCertificationResult(
    certificationCourseId,
    framework,
    sessionId,
    resultRecipientEmail,
    null,
    null,
    null,
    new Date(),
    isPending,
  );
}

function buildCertificationResultForSession(
  certificationCourseId: number,
  framework: Framework,
  sessionId: number,
  isPending = false,
) {
  return buildCertificationResult(
    certificationCourseId,
    framework,
    sessionId,
    'foo@example.net',
    null,
    null,
    null,
    new Date(),
    isPending,
  );
}

function buildCertificationResultForLearner(
  certificationCourseId: number,
  framework: Framework,
  learnerId: number | null,
  learnerFirstName: string | null,
  learnerLastName: string | null,
  startedAt: Date,
  isPending = false,
) {
  const sessionId = databaseBuilder.factory.buildSession().id;
  return buildCertificationResult(
    certificationCourseId,
    framework,
    sessionId,
    'foo@example.net',
    learnerId,
    learnerFirstName,
    learnerLastName,
    startedAt,
    isPending,
  );
}

function buildCertificationResult(
  certificationCourseId: number,
  framework: Framework,
  sessionId: number,
  resultRecipientEmail: string,
  learnerId: number | null,
  learnerFirstName: string | null,
  learnerLastName: string | null,
  startedAt: Date,
  isPending: boolean,
) {
  let pixScore: number | null = null;
  let competenceMarks: Array<{ level: number; competenceCode: string }> | null = [];
  let competenceMarksForDBResult: Array<{ level: number; competenceId: string }> | null = null;
  let hasAcquiredClea: boolean | null = null;
  if (framework === Frameworks.CORE || framework === Frameworks.CLEA) {
    pixScore = 678;
    competenceMarks = [
      {
        level: 1,
        competenceCode: '1.1',
      },
      {
        level: 7,
        competenceCode: '2.2',
      },
    ];
    competenceMarksForDBResult = [
      {
        level: 1,
        competenceId: 'competenceABC123',
      },
      {
        level: 7,
        competenceId: 'competenceDEF456',
      },
    ];
  }
  if (framework === Frameworks.CLEA) {
    hasAcquiredClea = true;
  }
  const data = {
    certificationId: certificationCourseId,
    algorithmEngineVersion: AlgorithmEngineVersion.V3,
    firstName: learnerFirstName ?? `firstName ${certificationCourseId}`,
    lastName: learnerLastName ?? `lastName ${certificationCourseId}`,
    birthdate: '1990-01-01',
    birthplace: `birthplace ${certificationCourseId}`,
    birthCountry: `birthCountry ${certificationCourseId}`,
    externalId: `externalId ${certificationCourseId}`,
    framework,
    status: CERTIFICATION_RESULT_STATUSES.REJECTED,
    reachedMeshIndex: 1,
    pixScore,
    competenceMarks,
    hasAcquiredClea,
    v2ComplementaryCertification: null,
    commentForOrganization: `commentForOrganization ${certificationCourseId}`,
    commentByAutoJury: AutoJuryCommentKeys.REJECTED_DUE_TO_ZERO_PIX_SCORE,
    certificationCenter: `certificationCenter ${certificationCourseId}`,
    startedAt,
    sessionId,
  };
  const userId = databaseBuilder.factory.buildUser().id;
  const candidateId = databaseBuilder.factory.buildCertificationCandidate({
    sessionId,
    userId,
    resultRecipientEmail,
  }).id;
  databaseBuilder.factory.buildCertificationCourse({
    id: certificationCourseId,
    sessionId,
    userId,
    candidateId,
  });
  const certificationResultId = databaseBuilder.factory.buildCertificationResult({
    id: `20000002-2002-2002-2002-20000000000${certificationCourseId}`,
    algorithmEngineVersion: data.algorithmEngineVersion,
    firstName: data.firstName,
    lastName: data.lastName,
    birthdate: data.birthdate,
    birthplace: data.birthplace,
    birthCountry: data.birthCountry,
    externalId: data.externalId,
    framework: data.framework,
    status: isPending ? PENDING_CERTIFICATION_RESULT_STATUS : data.status,
    reachedMeshIndex: data.reachedMeshIndex,
    pixScore: data.pixScore,
    competenceMarks: competenceMarksForDBResult,
    hasAcquiredClea: data.hasAcquiredClea,
    commentForOrganization: data.commentForOrganization,
    commentByAutoJury: data.commentByAutoJury,
    certificationCenter: data.certificationCenter,
    startedAt: data.startedAt,
  }).id;
  databaseBuilder.factory.buildUserCertificationResult({
    userId,
    sessionId,
    certificationCourseId,
    certificationResultId,
    organizationLearnerId: learnerId,
  });
  return data;
}
