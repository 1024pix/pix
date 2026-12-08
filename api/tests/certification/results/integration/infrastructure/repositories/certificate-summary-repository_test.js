import { expect } from 'chai';

import {
  CERTIFICATION_RESULT_STATUSES,
  PENDING_CERTIFICATION_RESULT_STATUS,
} from '../../../../../../src/certification/results/domain/constants.ts';
import {
  CERTIFICATE_STATUSES,
  CERTIFICATE_TYPES,
  EXTRA_CERTIFICATE_STATUSES,
} from '../../../../../../src/certification/results/domain/models/CertificateSummary.js';
import * as certificateSummaryRepository from '../../../../../../src/certification/results/infrastructure/repositories/certificate-summary-repository.js';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { ComplementaryCertificationCourseResult } from '../../../../../../src/certification/shared/domain/models/ComplementaryCertificationCourseResult.js';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';
import { JuryCommentContexts } from '../../../../../../src/certification/shared/domain/models/JuryComment.js';
import { AssessmentResult } from '../../../../../../src/shared/domain/models/AssessmentResult.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { useFeatureToggle } from '../../../../../tooling/test-utils/use-feature-toggle.js';

describe('Integration | Infrastructure | Repository | Certification summary', function () {
  describe('#findByUserId', function () {
    beforeEach(async function () {
      await useFeatureToggle('readNewCertificationResults', false);
    });

    describe('when the user has no certification taken', function () {
      it('should return an empty array', async function () {
        // given
        const user = databaseBuilder.factory.buildUser({});
        await databaseBuilder.commit();

        // when
        const certificationTaken = await certificateSummaryRepository.findByUserId({ userId: user.id });

        // then
        expect(certificationTaken).to.be.empty;
      });
    });

    describe('when the user has no certification scored', function () {
      it('should return an empty array', async function () {
        // given
        const session = databaseBuilder.factory.buildSession({
          certificationCenter: 'Centre de certif pix',
        });
        const certificationCourse = databaseBuilder.factory.buildCertificationCourse({
          sessionId: session.id,
          framework: Frameworks.CORE,
        });
        await databaseBuilder.commit();

        // when
        const certificationTaken = await certificateSummaryRepository.findByUserId({
          userId: certificationCourse.userId,
        });

        // then
        expect(certificationTaken).to.be.empty;
      });
    });

    describe('for v2 certifications', function () {
      describe('when the user has a core certification taken', function () {
        it('should return an array with the certificate summary', async function () {
          // given
          const session = databaseBuilder.factory.buildSession({
            certificationCenter: 'Centre de certif pix',
          });
          const certificationCourse = databaseBuilder.factory.buildCertificationCourse({
            sessionId: session.id,
            framework: Frameworks.CORE,
            version: AlgorithmEngineVersion.V2,
          });
          const assessmentResult = databaseBuilder.factory.buildAssessmentResult({
            status: AssessmentResult.status.VALIDATED,
            commentForCandidate: 'blabla',
            reachedMeshIndex: null,
          });
          databaseBuilder.factory.buildCertificationCourseLastAssessmentResult({
            certificationCourseId: certificationCourse.id,
            lastAssessmentResultId: assessmentResult.id,
          });
          await databaseBuilder.commit();

          // when
          const certificationTaken = await certificateSummaryRepository.findByUserId({
            userId: certificationCourse.userId,
          });

          // then
          expect(certificationTaken).to.deepEqualArray([
            domainBuilder.certification.results.buildCertificateSummary({
              id: certificationCourse.id,
              certificationCenterName: session.certificationCenter,
              certificationFramework: certificationCourse.framework,
              certificationStartedAt: certificationCourse.createdAt,
              extraCertificationStatus: EXTRA_CERTIFICATE_STATUSES.NOT_APPLICABLE,
              juryComment: {
                commentByAutoJury: undefined,
                fallbackComment: assessmentResult.commentForCandidate,
              },
              pixScore: assessmentResult.pixScore,
              status: CERTIFICATE_STATUSES.VALIDATED,
              verificationCode: certificationCourse.verificationCode,
              certificateType: CERTIFICATE_TYPES.ATTESTATION,
              reachedMeshLevel: null,
            }),
          ]);
        });
      });

      describe('when the user has a double certifications taken', function () {
        describe('when the certification has a complementary', function () {
          it('should return an array with the certificate summary', async function () {
            // given
            const session = databaseBuilder.factory.buildSession({
              certificationCenter: 'Centre de certif pix',
            });

            const certificationCourse = databaseBuilder.factory.buildCertificationCourse({
              sessionId: session.id,
              framework: Frameworks.EDU_1ER_DEGRE,
              version: AlgorithmEngineVersion.V2,
            });
            const assessmentResult = databaseBuilder.factory.buildAssessmentResult({
              status: AssessmentResult.status.VALIDATED,
              reachedMeshIndex: null,
            });
            databaseBuilder.factory.buildCertificationCourseLastAssessmentResult({
              certificationCourseId: certificationCourse.id,
              lastAssessmentResultId: assessmentResult.id,
            });

            const complementaryCertificationCourse = databaseBuilder.factory.buildComplementaryCertificationCourse({
              certificationCourseId: certificationCourse.id,
            });
            databaseBuilder.factory.buildComplementaryCertificationCourseResult({
              source: ComplementaryCertificationCourseResult.sources.PIX,
              acquired: true,
              complementaryCertificationCourseId: complementaryCertificationCourse.id,
              complementaryCertificationBadgeId: complementaryCertificationCourse.complementaryCertificationBadgeId,
            });
            databaseBuilder.factory.buildComplementaryCertificationCourseResult({
              source: ComplementaryCertificationCourseResult.sources.EXTERNAL,
              acquired: true,
              complementaryCertificationCourseId: complementaryCertificationCourse.id,
              complementaryCertificationBadgeId: complementaryCertificationCourse.complementaryCertificationBadgeId,
            });

            await databaseBuilder.commit();

            // when
            const certificationTaken = await certificateSummaryRepository.findByUserId({
              userId: certificationCourse.userId,
            });

            // then
            expect(certificationTaken).to.deepEqualArray([
              domainBuilder.certification.results.buildCertificateSummary({
                id: certificationCourse.id,
                certificationCenterName: session.certificationCenter,
                certificationFramework: certificationCourse.framework,
                certificationStartedAt: certificationCourse.createdAt,
                extraCertificationStatus: EXTRA_CERTIFICATE_STATUSES.ACQUIRED,
                juryComment: {
                  commentByAutoJury: undefined,
                  fallbackComment: assessmentResult.commentForCandidate,
                },
                pixScore: assessmentResult.pixScore,
                status: CERTIFICATE_STATUSES.VALIDATED,
                verificationCode: certificationCourse.verificationCode,
                certificateType: CERTIFICATE_TYPES.ATTESTATION,
                reachedMeshLevel: null,
              }),
            ]);
          });
        });
      });
    });

    describe('for v3 certifications', function () {
      describe('when the user has a core certification taken', function () {
        it('should return an array with the certificate summary', async function () {
          // given
          const session = databaseBuilder.factory.buildSession({
            certificationCenter: 'Centre de certif pix',
          });
          const certificationCourse = databaseBuilder.factory.buildCertificationCourse({
            sessionId: session.id,
            framework: Frameworks.CORE,
            version: AlgorithmEngineVersion.V3,
          });
          const assessmentResult = databaseBuilder.factory.buildAssessmentResult({
            status: AssessmentResult.status.VALIDATED,
            commentForCandidate: 'blabla',
            reachedMeshIndex: 1,
          });
          databaseBuilder.factory.buildCertificationCourseLastAssessmentResult({
            certificationCourseId: certificationCourse.id,
            lastAssessmentResultId: assessmentResult.id,
          });
          await databaseBuilder.commit();

          // when
          const certificationTaken = await certificateSummaryRepository.findByUserId({
            userId: certificationCourse.userId,
          });

          // then
          expect(certificationTaken).to.deepEqualArray([
            domainBuilder.certification.results.buildCertificateSummary({
              id: certificationCourse.id,
              certificationCenterName: session.certificationCenter,
              certificationFramework: certificationCourse.framework,
              certificationStartedAt: certificationCourse.createdAt,
              extraCertificationStatus: EXTRA_CERTIFICATE_STATUSES.NOT_APPLICABLE,
              juryComment: {
                commentByAutoJury: undefined,
                fallbackComment: assessmentResult.commentForCandidate,
              },
              pixScore: assessmentResult.pixScore,
              status: CERTIFICATE_STATUSES.VALIDATED,
              verificationCode: certificationCourse.verificationCode,
              certificateType: CERTIFICATE_TYPES.CERTIFICATE,
              reachedMeshLevel: 'LEVEL_BEGINNER_1',
            }),
          ]);
        });
      });

      describe('when the user has a Pix+ certification taken', function () {
        it('should return an array with the certificate summary', async function () {
          // given
          const session = databaseBuilder.factory.buildSession({
            certificationCenter: 'Centre de certif pix',
          });
          const certificationCourse = databaseBuilder.factory.buildCertificationCourse({
            sessionId: session.id,
            framework: Frameworks.DROIT,
            version: AlgorithmEngineVersion.V3,
          });
          const assessmentResult = databaseBuilder.factory.buildAssessmentResult({
            status: AssessmentResult.status.VALIDATED,
            commentForCandidate: 'blabla',
            reachedMeshIndex: 3,
          });
          databaseBuilder.factory.buildCertificationCourseLastAssessmentResult({
            certificationCourseId: certificationCourse.id,
            lastAssessmentResultId: assessmentResult.id,
          });
          await databaseBuilder.commit();

          // when
          const certificationTaken = await certificateSummaryRepository.findByUserId({
            userId: certificationCourse.userId,
          });

          // then
          expect(certificationTaken).to.deepEqualArray([
            domainBuilder.certification.results.buildCertificateSummary({
              id: certificationCourse.id,
              certificationCenterName: session.certificationCenter,
              certificationFramework: certificationCourse.framework,
              certificationStartedAt: certificationCourse.createdAt,
              extraCertificationStatus: EXTRA_CERTIFICATE_STATUSES.NOT_APPLICABLE,
              juryComment: {
                commentByAutoJury: undefined,
                fallbackComment: assessmentResult.commentForCandidate,
              },
              pixScore: assessmentResult.pixScore,
              status: CERTIFICATE_STATUSES.VALIDATED,
              verificationCode: certificationCourse.verificationCode,
              certificateType: CERTIFICATE_TYPES.CERTIFICATE,
              reachedMeshLevel: 'LEVEL_EXPERT',
            }),
          ]);
        });
      });

      describe('when the user has a Pix+ EDU certification with an external jury result', function () {
        it('should return an array with the certificate summary using the external jury level', async function () {
          // given
          const session = databaseBuilder.factory.buildSession({
            certificationCenter: 'Centre de certif pix',
          });
          const certificationCourse = databaseBuilder.factory.buildCertificationCourse({
            sessionId: session.id,
            framework: Frameworks.EDU_2ND_DEGRE,
            version: AlgorithmEngineVersion.V3,
          });
          const assessmentResult = databaseBuilder.factory.buildAssessmentResult({
            status: AssessmentResult.status.VALIDATED,
            commentForCandidate: 'blabla',
            reachedMeshIndex: 0,
            eduV3ExternalJuryResult: 'EXPERT',
          });
          databaseBuilder.factory.buildCertificationCourseLastAssessmentResult({
            certificationCourseId: certificationCourse.id,
            lastAssessmentResultId: assessmentResult.id,
          });
          await databaseBuilder.commit();

          // when
          const certificationTaken = await certificateSummaryRepository.findByUserId({
            userId: certificationCourse.userId,
          });

          // then
          expect(certificationTaken).to.deepEqualArray([
            domainBuilder.certification.results.buildCertificateSummary({
              id: certificationCourse.id,
              certificationCenterName: session.certificationCenter,
              certificationFramework: certificationCourse.framework,
              certificationStartedAt: certificationCourse.createdAt,
              extraCertificationStatus: EXTRA_CERTIFICATE_STATUSES.NOT_APPLICABLE,
              juryComment: {
                commentByAutoJury: undefined,
                fallbackComment: assessmentResult.commentForCandidate,
              },
              pixScore: assessmentResult.pixScore,
              status: CERTIFICATE_STATUSES.VALIDATED,
              verificationCode: certificationCourse.verificationCode,
              certificateType: CERTIFICATE_TYPES.CERTIFICATE,
              reachedMeshLevel: 'LEVEL_EXPERT',
            }),
          ]);
        });
      });

      describe('when the user has a double certifications taken', function () {
        it('should return an array with the certificate summary', async function () {
          // given
          const session = databaseBuilder.factory.buildSession({
            certificationCenter: 'Centre de certif pix',
          });

          const certificationCourse = databaseBuilder.factory.buildCertificationCourse({
            sessionId: session.id,
            framework: Frameworks.CLEA,
            version: AlgorithmEngineVersion.V3,
          });
          const assessmentResult = databaseBuilder.factory.buildAssessmentResult({
            status: AssessmentResult.status.VALIDATED,
            reachedMeshIndex: null,
          });
          databaseBuilder.factory.buildCertificationCourseLastAssessmentResult({
            certificationCourseId: certificationCourse.id,
            lastAssessmentResultId: assessmentResult.id,
          });

          const complementaryCertificationCourse = databaseBuilder.factory.buildComplementaryCertificationCourse({
            certificationCourseId: certificationCourse.id,
          });
          databaseBuilder.factory.buildComplementaryCertificationCourseResult({
            source: ComplementaryCertificationCourseResult.sources.PIX,
            acquired: true,
            complementaryCertificationCourseId: complementaryCertificationCourse.id,
            complementaryCertificationBadgeId: complementaryCertificationCourse.complementaryCertificationBadgeId,
          });
          databaseBuilder.factory.buildComplementaryCertificationCourseResult({
            source: ComplementaryCertificationCourseResult.sources.EXTERNAL,
            acquired: true,
            complementaryCertificationCourseId: complementaryCertificationCourse.id,
            complementaryCertificationBadgeId: complementaryCertificationCourse.complementaryCertificationBadgeId,
          });

          await databaseBuilder.commit();

          // when
          const certificationTaken = await certificateSummaryRepository.findByUserId({
            userId: certificationCourse.userId,
          });

          // then
          expect(certificationTaken).to.deepEqualArray([
            domainBuilder.certification.results.buildCertificateSummary({
              id: certificationCourse.id,
              certificationCenterName: session.certificationCenter,
              certificationFramework: certificationCourse.framework,
              certificationStartedAt: certificationCourse.createdAt,
              extraCertificationStatus: EXTRA_CERTIFICATE_STATUSES.ACQUIRED,
              juryComment: {
                commentByAutoJury: undefined,
                fallbackComment: assessmentResult.commentForCandidate,
              },
              pixScore: assessmentResult.pixScore,
              status: CERTIFICATE_STATUSES.VALIDATED,
              verificationCode: certificationCourse.verificationCode,
              certificateType: CERTIFICATE_TYPES.CERTIFICATE,
              reachedMeshLevel: null,
            }),
          ]);
        });
      });
    });

    context('when readNewCertificationResults feature toggle is enabled', function () {
      beforeEach(async function () {
        await useFeatureToggle('readNewCertificationResults', true);
      });

      it('should build a published V3 certification from its certification result', async function () {
        // given
        const userId = databaseBuilder.factory.buildUser().id;
        const { certificationCourse, certificationResult } = buildPublishedV3CertificationWithCertificationResult({
          userId,
        });
        await databaseBuilder.commit();

        // when
        const certificateSummaries = await certificateSummaryRepository.findByUserId({ userId });

        // then
        expect(certificateSummaries).to.deepEqualArray([
          domainBuilder.certification.results.buildCertificateSummary({
            id: certificationCourse.id,
            verificationCode: certificationResult.verificationCode,
            certificationStartedAt: certificationResult.startedAt,
            certificationFramework: Frameworks.CORE,
            certificationCenterName: certificationResult.certificationCenter,
            pixScore: certificationResult.pixScore,
            juryComment: {
              commentByAutoJury: undefined,
              fallbackComment: certificationResult.commentForCandidate,
            },
            status: CERTIFICATE_STATUSES.VALIDATED,
            extraCertificationStatus: EXTRA_CERTIFICATE_STATUSES.NOT_APPLICABLE,
            certificateType: CERTIFICATE_TYPES.CERTIFICATE,
            reachedMeshLevel: 'LEVEL_INDEPENDENT_3',
          }),
        ]);
      });

      [
        { hasAcquiredClea: true, extraCertificationStatus: EXTRA_CERTIFICATE_STATUSES.ACQUIRED },
        { hasAcquiredClea: false, extraCertificationStatus: EXTRA_CERTIFICATE_STATUSES.NOT_ACQUIRED },
      ].forEach(({ hasAcquiredClea, extraCertificationStatus }) => {
        it(`should set the extra certification status to ${extraCertificationStatus} for a published V3 CLEA certification when hasAcquiredClea is ${hasAcquiredClea}`, async function () {
          // given
          const userId = databaseBuilder.factory.buildUser().id;
          buildPublishedV3CertificationWithCertificationResult({
            userId,
            framework: Frameworks.CLEA,
            certificationResult: { hasAcquiredClea },
          });
          await databaseBuilder.commit();

          // when
          const [certificateSummary] = await certificateSummaryRepository.findByUserId({ userId });

          // then
          expect(certificateSummary.extraCertificationStatus).to.equal(extraCertificationStatus);
        });
      });

      it('should use the external jury result of a published V3 Pix+ EDU certification', async function () {
        // given
        const userId = databaseBuilder.factory.buildUser().id;
        buildPublishedV3CertificationWithCertificationResult({
          userId,
          framework: Frameworks.EDU_2ND_DEGRE,
          certificationResult: { reachedMeshIndex: 0, v3EduExternalJuryResult: 'EXPERT' },
        });
        await databaseBuilder.commit();

        // when
        const [certificateSummary] = await certificateSummaryRepository.findByUserId({ userId });

        // then
        expect(certificateSummary.reachedMeshLevel).to.equal('LEVEL_EXPERT');
      });

      it('should build a rejected published V3 certification from its certification result', async function () {
        // given
        const userId = databaseBuilder.factory.buildUser().id;
        buildPublishedV3CertificationWithCertificationResult({
          userId,
          certificationResult: {
            status: CERTIFICATION_RESULT_STATUSES.REJECTED,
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
        expect(certificateSummary.reachedMeshLevel).to.be.null;
        expect(certificateSummary.juryComment.commentByAutoJury).to.equal('FRAUD');
        expect(certificateSummary.juryComment.context).to.equal(JuryCommentContexts.CANDIDATE);
      });

      it('should skip a published V3 certification whose certification result is still pending', async function () {
        // given
        const userId = databaseBuilder.factory.buildUser().id;
        buildPublishedV3CertificationWithCertificationResult({
          userId,
          certificationResult: {
            status: PENDING_CERTIFICATION_RESULT_STATUS,
            deliveredAt: null,
            franceCompetencesMinScore: null,
            maxReachableLevel: null,
            reachedMeshIndex: null,
            pixScore: null,
            commentForCandidate: null,
            competenceMarks: null,
          },
        });
        await databaseBuilder.commit();

        // when
        const certificateSummaries = await certificateSummaryRepository.findByUserId({ userId });

        // then
        expect(certificateSummaries).to.deep.equal([]);
      });

      it('should keep the legacy source for other certifications, skip published V3 certifications without certification result, and keep the order', async function () {
        // given
        const userId = databaseBuilder.factory.buildUser().id;
        const publishedV2 = buildCertificationCourseWithAssessmentResult({
          userId,
          version: AlgorithmEngineVersion.V2,
          isPublished: true,
          pixScore: 20,
        });
        const { certificationCourse: publishedV3 } = buildPublishedV3CertificationWithCertificationResult({
          userId,
          certificationResult: { pixScore: 345 },
        });
        buildCertificationCourseWithAssessmentResult({
          userId,
          version: AlgorithmEngineVersion.V3,
          isPublished: true,
          pixScore: 30,
        });
        const notPublishedV3 = buildCertificationCourseWithAssessmentResult({
          userId,
          version: AlgorithmEngineVersion.V3,
          isPublished: false,
          pixScore: 40,
        });
        await databaseBuilder.commit();

        // when
        const certificateSummaries = await certificateSummaryRepository.findByUserId({ userId });

        // then
        expect(
          certificateSummaries.map(({ id, status, pixScore, certificateType }) => ({
            id,
            status,
            pixScore,
            certificateType,
          })),
        ).to.deep.equal([
          {
            id: publishedV2.id,
            status: CERTIFICATE_STATUSES.VALIDATED,
            pixScore: 20,
            certificateType: CERTIFICATE_TYPES.ATTESTATION,
          },
          {
            id: publishedV3.id,
            status: CERTIFICATE_STATUSES.VALIDATED,
            pixScore: 345,
            certificateType: CERTIFICATE_TYPES.CERTIFICATE,
          },
          {
            id: notPublishedV3.id,
            status: CERTIFICATE_STATUSES.WAITING_FOR_RESULTS,
            pixScore: 40,
            certificateType: CERTIFICATE_TYPES.CERTIFICATE,
          },
        ]);
      });
    });
  });
});

function buildCertificationCourseWithAssessmentResult({ userId, version, isPublished, pixScore }) {
  const session = databaseBuilder.factory.buildSession({ version });
  const certificationCourse = databaseBuilder.factory.buildCertificationCourse({
    userId,
    sessionId: session.id,
    framework: Frameworks.CORE,
    version,
    isPublished,
  });
  const assessmentResult = databaseBuilder.factory.buildAssessmentResult({
    status: AssessmentResult.status.VALIDATED,
    pixScore,
    reachedMeshIndex: 1,
  });
  databaseBuilder.factory.buildCertificationCourseLastAssessmentResult({
    certificationCourseId: certificationCourse.id,
    lastAssessmentResultId: assessmentResult.id,
  });
  return certificationCourse;
}

function buildPublishedV3CertificationWithCertificationResult({
  userId,
  framework = Frameworks.CORE,
  certificationResult = {},
}) {
  const session = databaseBuilder.factory.buildSession({
    certificationCenter: 'Centre lu par l’ancien circuit',
    version: AlgorithmEngineVersion.V3,
  });
  const certificationCourse = databaseBuilder.factory.buildCertificationCourse({
    userId,
    sessionId: session.id,
    framework,
    version: AlgorithmEngineVersion.V3,
    isPublished: true,
  });
  const assessmentResult = databaseBuilder.factory.buildAssessmentResult({
    status: AssessmentResult.status.VALIDATED,
    pixScore: 1,
    reachedMeshIndex: 1,
    commentForCandidate: 'Commentaire lu par l’ancien circuit',
  });
  databaseBuilder.factory.buildCertificationCourseLastAssessmentResult({
    certificationCourseId: certificationCourse.id,
    lastAssessmentResultId: assessmentResult.id,
  });
  const certificationResultRow = databaseBuilder.factory.buildCertificationResult({
    status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
    framework,
    verificationCode: 'P-NEWCIRCUIT',
    certificationCenter: 'Centre lu dans certification_results',
    startedAt: new Date('2026-03-01'),
    pixScore: 345,
    reachedMeshIndex: 3,
    commentForCandidate: 'Commentaire lu dans certification_results',
    ...certificationResult,
  });
  databaseBuilder.factory.buildUserCertificationResult({
    certificationResultId: certificationResultRow.id,
    userId,
    sessionId: session.id,
    certificationCourseId: certificationCourse.id,
  });
  return { certificationCourse, certificationResult: certificationResultRow };
}
