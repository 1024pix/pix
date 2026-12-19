import { expect } from 'chai';

import {
  CERTIFICATION_RESULT_STATUSES,
  PENDING_CERTIFICATION_RESULT_STATUS,
} from '../../../../../../src/certification/results/domain/constants.ts';
import {
  CERTIFICATE_STATUSES,
  CERTIFICATE_TYPES,
  CertificateSummary,
  EXTRA_CERTIFICATE_STATUSES,
} from '../../../../../../src/certification/results/domain/models/CertificateSummary.js';
import * as certificateSummaryRepository from '../../../../../../src/certification/results/infrastructure/repositories/certificate-summary-repository.ts';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';
import {
  type JuryComment,
  JuryCommentContexts,
} from '../../../../../../src/certification/shared/domain/models/JuryComment.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

const certificationDomainBuilder = domainBuilder.certification as {
  results: {
    buildCertificateSummary: (data: Record<string, unknown>) => CertificateSummary;
  };
  shared: {
    buildJuryComment: { candidate: (data: { fallbackComment: string | null }) => JuryComment };
  };
};

describe('Certification | Results | Integration | Infrastructure | Repository | Certificate summary', function () {
  describe('#findByUserId', function () {
    it('returns an empty array when the user has no certification', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      await databaseBuilder.commit();

      // when
      const certificateSummaries = await certificateSummaryRepository.findByUserId({ userId });

      // then
      expect(certificateSummaries).to.deep.equal([]);
    });

    it('builds a started certification without result as waiting for results', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      const certificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
      const sessionId = databaseBuilder.factory.buildSession({
        certificationCenterId,
        certificationCenter: 'Centre des Anges',
      }).id;
      const certificationCourseId = databaseBuilder.factory.buildCertificationCourse({
        userId,
        sessionId,
        version: AlgorithmEngineVersion.V3,
        framework: Frameworks.CLEA,
        verificationCode: 'P-ABC123',
        createdAt: new Date('2026-03-01'),
      }).id;
      await databaseBuilder.commit();

      // when
      const certificateSummaries = await certificateSummaryRepository.findByUserId({ userId });

      // then
      expect(certificateSummaries).to.deep.equal([
        certificationDomainBuilder.results.buildCertificateSummary({
          id: certificationCourseId,
          verificationCode: 'P-ABC123',
          certificationStartedAt: new Date('2026-03-01'),
          certificationFramework: Frameworks.CLEA,
          certificationCenterName: 'Centre des Anges',
          pixScore: null,
          juryComment: certificationDomainBuilder.shared.buildJuryComment.candidate({ fallbackComment: null }),
          status: CERTIFICATE_STATUSES.WAITING_FOR_RESULTS,
          extraCertificationStatus: null,
          certificateType: CERTIFICATE_TYPES.CERTIFICATE,
          reachedMeshLevel: null,
        }),
      ]);
    });

    it('ignores a certification without result in a published session', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      const sessionId = databaseBuilder.factory.buildSession({ publishedAt: new Date('2026-03-10') }).id;
      databaseBuilder.factory.buildCertificationCourse({ userId, sessionId });
      await databaseBuilder.commit();

      // when
      const certificateSummaries = await certificateSummaryRepository.findByUserId({ userId });

      // then
      expect(certificateSummaries).to.deep.equal([]);
    });

    it('builds a published certification from its certification result', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      const { certificationCourseId, certificationResult } = buildCertificationWithResult({
        userId,
        certificationResult: {
          status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
          algorithmEngineVersion: AlgorithmEngineVersion.V3,
          framework: Frameworks.CORE,
          verificationCode: 'P-ABC123',
          certificationCenter: 'Centre des Anges',
          startedAt: new Date('2026-03-01'),
          pixScore: 345,
          reachedMeshIndex: 3,
          commentForCandidate: 'Bravo',
        },
      });
      await databaseBuilder.commit();

      // when
      const certificateSummaries = await certificateSummaryRepository.findByUserId({ userId });

      // then
      expect(certificateSummaries).to.deep.equal([
        certificationDomainBuilder.results.buildCertificateSummary({
          id: certificationCourseId,
          verificationCode: 'P-ABC123',
          certificationStartedAt: certificationResult.startedAt,
          certificationFramework: Frameworks.CORE,
          certificationCenterName: 'Centre des Anges',
          pixScore: 345,
          juryComment: certificationDomainBuilder.shared.buildJuryComment.candidate({ fallbackComment: 'Bravo' }),
          status: CERTIFICATE_STATUSES.VALIDATED,
          extraCertificationStatus: EXTRA_CERTIFICATE_STATUSES.NOT_APPLICABLE,
          certificateType: CERTIFICATE_TYPES.CERTIFICATE,
          reachedMeshLevel: 'LEVEL_INDEPENDENT_3',
        }),
      ]);
    });

    it('builds a pending certification as waiting for results', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      const { certificationCourseId } = buildCertificationWithResult({
        userId,
        certificationResult: {
          status: PENDING_CERTIFICATION_RESULT_STATUS,
          algorithmEngineVersion: AlgorithmEngineVersion.V3,
          framework: Frameworks.CLEA,
          deliveredAt: null,
          franceCompetencesMinScore: null,
          maxReachableLevel: null,
          reachedMeshIndex: null,
          pixScore: null,
          commentForCandidate: null,
          hasAcquiredClea: null,
          competenceMarks: null,
        },
      });
      await databaseBuilder.commit();

      // when
      const [certificateSummary] = await certificateSummaryRepository.findByUserId({ userId });

      // then
      expect(certificateSummary.id).to.equal(certificationCourseId);
      expect(certificateSummary.status).to.equal(CERTIFICATE_STATUSES.WAITING_FOR_RESULTS);
      expect(certificateSummary.extraCertificationStatus).to.equal(null);
      expect(certificateSummary.pixScore).to.equal(null);
      expect(certificateSummary.reachedMeshLevel).to.equal(null);
    });

    it('builds a rejected certification without mesh level', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      buildCertificationWithResult({
        userId,
        certificationResult: {
          status: CERTIFICATION_RESULT_STATUSES.REJECTED,
          algorithmEngineVersion: AlgorithmEngineVersion.V3,
          pixScore: 0,
          commentByAutoJury: 'FRAUD',
        },
      });
      await databaseBuilder.commit();

      // when
      const [certificateSummary] = await certificateSummaryRepository.findByUserId({ userId });

      // then
      expect(certificateSummary.status).to.equal(CERTIFICATE_STATUSES.REJECTED);
      expect(certificateSummary.pixScore).to.equal(0);
      expect(certificateSummary.reachedMeshLevel).to.equal(null);
      expect(certificateSummary.juryComment).to.deep.include({
        commentByAutoJury: 'FRAUD',
        context: JuryCommentContexts.CANDIDATE,
      });
    });

    it('reads hasAcquiredClea for a CLEA certification', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      buildCertificationWithResult({
        userId,
        certificationResult: {
          status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
          algorithmEngineVersion: AlgorithmEngineVersion.V3,
          framework: Frameworks.CLEA,
          hasAcquiredClea: false,
        },
      });
      await databaseBuilder.commit();

      // when
      const [certificateSummary] = await certificateSummaryRepository.findByUserId({ userId });

      // then
      expect(certificateSummary.extraCertificationStatus).to.equal(EXTRA_CERTIFICATE_STATUSES.NOT_ACQUIRED);
    });

    it('reads both parts of a V2 Pix+ EDU certification', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      buildCertificationWithResult({
        userId,
        certificationResult: {
          status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
          algorithmEngineVersion: AlgorithmEngineVersion.V2,
          framework: Frameworks.EDU_1ER_DEGRE,
          pixScore: null,
          reachedMeshIndex: 1,
          v2ComplementaryVoletPixAcquired: true,
          v2EduVoletExterneAcquired: false,
        },
      });
      await databaseBuilder.commit();

      // when
      const [certificateSummary] = await certificateSummaryRepository.findByUserId({ userId });

      // then
      expect(certificateSummary.certificateType).to.equal(CERTIFICATE_TYPES.ATTESTATION);
      expect(certificateSummary.extraCertificationStatus).to.equal(EXTRA_CERTIFICATE_STATUSES.NOT_ACQUIRED);
    });

    it('reads the external jury result of a V3 Pix+ EDU certification', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      buildCertificationWithResult({
        userId,
        certificationResult: {
          status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
          algorithmEngineVersion: AlgorithmEngineVersion.V3,
          framework: Frameworks.EDU_2ND_DEGRE,
          reachedMeshIndex: 0,
          v3EduExternalJuryResult: 'EXPERT',
        },
      });
      await databaseBuilder.commit();

      // when
      const [certificateSummary] = await certificateSummaryRepository.findByUserId({ userId });

      // then
      expect(certificateSummary.reachedMeshLevel).to.equal('LEVEL_EXPERT');
    });

    it('returns once each certification of the user, with or without result, ordered by certification course', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      const otherUserId = databaseBuilder.factory.buildUser().id;
      const sessionId = databaseBuilder.factory.buildSession().id;
      const firstCertificationCourseId = databaseBuilder.factory.buildCertificationCourse({ userId, sessionId }).id;
      const secondCertificationCourseId = databaseBuilder.factory.buildCertificationCourse({ userId, sessionId }).id;
      const thirdCertificationCourseId = databaseBuilder.factory.buildCertificationCourse({ userId, sessionId }).id;
      buildResultForCertificationCourse({ userId, sessionId, certificationCourseId: thirdCertificationCourseId });
      buildResultForCertificationCourse({ userId, sessionId, certificationCourseId: firstCertificationCourseId });
      buildCertificationWithResult({ userId: otherUserId });
      databaseBuilder.factory.buildCertificationCourse({ userId: otherUserId, sessionId });
      await databaseBuilder.commit();

      // when
      const certificateSummaries = await certificateSummaryRepository.findByUserId({ userId });

      // then
      expect(certificateSummaries.map(({ id }) => id as number)).to.deep.equal([
        firstCertificationCourseId,
        secondCertificationCourseId,
        thirdCertificationCourseId,
      ]);
    });
  });
});

function buildCertificationWithResult({
  userId,
  certificationResult = {},
}: {
  userId: number;
  certificationResult?: Record<string, unknown>;
}) {
  const sessionId = databaseBuilder.factory.buildSession().id;
  const certificationCourseId = databaseBuilder.factory.buildCertificationCourse({ userId, sessionId }).id;
  const certificationResultRow = buildResultForCertificationCourse({
    userId,
    sessionId,
    certificationCourseId,
    certificationResult,
  });
  return { certificationCourseId, certificationResult: certificationResultRow };
}

function buildResultForCertificationCourse({
  userId,
  sessionId,
  certificationCourseId,
  certificationResult = {},
}: {
  userId: number;
  sessionId: number;
  certificationCourseId: number;
  certificationResult?: Record<string, unknown>;
}) {
  const certificationResultRow = databaseBuilder.factory.buildCertificationResult({
    status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
    ...certificationResult,
  });
  databaseBuilder.factory.buildUserCertificationResult({
    certificationResultId: certificationResultRow.id,
    userId,
    sessionId,
    certificationCourseId,
  });
  return certificationResultRow;
}
