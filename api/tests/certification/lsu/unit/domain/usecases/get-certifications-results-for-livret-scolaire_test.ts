import { expect } from 'chai';
import sinon from 'sinon';

import type { Competence, CompetenceProps } from '../../../../../../src/certification/lsu/domain/models/Competence.ts';
import type { Learner, LearnerProps } from '../../../../../../src/certification/lsu/domain/models/Learner.ts';
import type {
  Certificate,
  CertificateProps,
} from '../../../../../../src/certification/lsu/domain/read-models/Certificate.ts';
import type {
  CertificationResult,
  CertificationResultProps,
} from '../../../../../../src/certification/lsu/domain/read-models/CertificationResult.ts';
import type {
  CertificationsResults,
  CertificationsResultsProps,
} from '../../../../../../src/certification/lsu/domain/read-models/CertificationsResults.ts';
import { getCertificationsResultsForLivretScolaire } from '../../../../../../src/certification/lsu/domain/usecases/get-certifications-results-for-livret-scolaire.ts';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

const certificationDomainBuilder = domainBuilder.certification as {
  lsu: {
    buildCertificate: (data?: Partial<CertificateProps>) => Certificate;
    buildCertificationResult: (data?: Partial<CertificationResultProps>) => CertificationResult;
    buildCertificationsResults: (data?: Partial<CertificationsResultsProps>) => CertificationsResults;
    buildCompetence: (data?: Partial<CompetenceProps>) => Competence;
    buildLearner: (data?: Partial<LearnerProps>) => Learner;
  };
};

describe('Certification | LSU | Unit | Domain | UseCases | get-certifications-results-for-livret-scolaire', function () {
  it('returns the most recent certification of the learners of the UAI, with the Pix competences sorted by code', async function () {
    // given
    const uai = '0123456A';
    const competence11 = certificationDomainBuilder.lsu.buildCompetence({ id: 'recCompetence11', code: '1.1' });
    const competence52 = certificationDomainBuilder.lsu.buildCompetence({ id: 'recCompetence52', code: '5.2' });
    const certificationResult = certificationDomainBuilder.lsu.buildCertificationResult({
      certificationCourseId: 456,
      status: 'validated',
      competenceLevels: [{ competenceId: 'recCompetence52', level: 2 }],
    });

    const organizationLearnerAdapter = { findByOrganizationUAI: sinon.stub() };
    organizationLearnerAdapter.findByOrganizationUAI
      .withArgs({ uai })
      .resolves([
        certificationDomainBuilder.lsu.buildLearner({ userId: 1 }),
        certificationDomainBuilder.lsu.buildLearner({ userId: 2 }),
      ]);
    const learningContentAdapter = { findPixCompetences: sinon.stub() };
    learningContentAdapter.findPixCompetences.resolves([competence52, competence11]);
    const certificationResultRepository = { findMostRecentByUserIds: sinon.stub() };
    certificationResultRepository.findMostRecentByUserIds.withArgs({ userIds: [1, 2] }).resolves([certificationResult]);

    // when
    const certificationsResults = await getCertificationsResultsForLivretScolaire({
      uai,
      organizationLearnerAdapter,
      learningContentAdapter,
      certificationResultRepository,
    });

    // then
    expect(certificationsResults).to.deep.equal(
      certificationDomainBuilder.lsu.buildCertificationsResults({
        certifications: [
          certificationDomainBuilder.lsu.buildCertificate({
            ...certificationResult,
            id: 456,
            date: certificationResult.startedAt,
            competenceResults: [{ competenceId: '5.2', level: 2 }],
          }),
        ],
        competences: [competence11, competence52],
      }),
    );
  });
});
