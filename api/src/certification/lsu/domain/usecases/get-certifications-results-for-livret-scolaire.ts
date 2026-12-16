import type { Competence } from '../models/Competence.ts';
import type { Learner } from '../models/Learner.ts';
import { Certificate } from '../read-models/Certificate.ts';
import type { CertificationResult } from '../read-models/CertificationResult.ts';
import { CertificationsResults } from '../read-models/CertificationsResults.ts';

type OrganizationLearnerAdapter = {
  findByOrganizationUAI: ({ uai }: { uai: string }) => Promise<Learner[]>;
};

type LearningContentAdapter = {
  findPixCompetences: () => Promise<Competence[]>;
};

type CertificationResultRepository = {
  findMostRecentByUserIds: ({ userIds }: { userIds: number[] }) => Promise<CertificationResult[]>;
};

export async function getCertificationsResultsForLivretScolaire({
  uai,
  organizationLearnerAdapter,
  learningContentAdapter,
  certificationResultRepository,
}: {
  uai: string;
  organizationLearnerAdapter: OrganizationLearnerAdapter;
  learningContentAdapter: LearningContentAdapter;
  certificationResultRepository: CertificationResultRepository;
}) {
  const [learners, competences] = await Promise.all([
    organizationLearnerAdapter.findByOrganizationUAI({ uai }),
    learningContentAdapter.findPixCompetences(),
  ]);

  const certificationResults = await certificationResultRepository.findMostRecentByUserIds({
    userIds: learners.map((learner) => learner.userId),
  });

  return new CertificationsResults({
    certifications: certificationResults.map((certificationResult) =>
      Certificate.from({ certificationResult, competences }),
    ),
    competences: competences.toSorted((a, b) => a.code.localeCompare(b.code)),
  });
}
