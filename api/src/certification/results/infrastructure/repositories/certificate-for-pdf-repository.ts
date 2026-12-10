import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { AlgorithmEngineVersion } from '../../../shared/domain/models/AlgorithmEngineVersion.js';
import { CompetenceMark } from '../../../shared/domain/models/CompetenceMark.js';
import type { Framework } from '../../../shared/domain/types.ts';
import { CERTIFICATION_RESULT_STATUSES } from '../../domain/constants.ts';
import { CertificationAttestation } from '../../domain/models/CertificationAttestation.js';
import { ResultCompetenceTree } from '../../domain/models/ResultCompetenceTree.js';
import { Certificate } from '../../domain/models/v3/Certificate.js';
import { CertifiedBadge } from '../../domain/read-models/CertifiedBadge.js';
import * as competenceTreeRepository from './competence-tree-repository.js';

type CompetenceTree = Awaited<ReturnType<typeof competenceTreeRepository.get>>;

type Row = {
  id: string;
  certificationCourseId: number;
  userId: number | null;
  algorithmEngineVersion: number;
  firstName: string;
  lastName: string;
  birthdate: string;
  birthplace: string | null;
  birthCountry: string | null;
  certificationCenter: string;
  startedAt: Date;
  deliveredAt: Date;
  framework: Framework;
  maxReachableLevel: number;
  pixScore: number | null;
  reachedMeshIndex: number | null;
  v3EduExternalJuryResult: string | null;
  verificationCode: string;
  hasAcquiredClea: boolean | null;
  cleaBadgeLabel: string | null;
  cleaBadgeImageUrl: string | null;
  cleaBadgeStickerUrl: string | null;
  cleaBadgeCertificateMessage: string | null;
};

type CompetenceResultRow = {
  certificationResultId: string;
  competenceId: string;
  level: number;
};

export async function getByCertificationCourseId({
  certificationCourseId,
  locale,
}: {
  certificationCourseId: number;
  locale: string;
}) {
  const knexConn = DomainTransaction.getConnection();

  const row = await knexConn('certification_results')
    .select({
      id: 'certification_results.id',
      certificationCourseId: 'user_certification_results.certificationCourseId',
      userId: 'user_certification_results.userId',
      algorithmEngineVersion: 'certification_results.algorithmEngineVersion',
      firstName: 'certification_results.firstName',
      lastName: 'certification_results.lastName',
      birthdate: 'certification_results.birthdate',
      birthplace: 'certification_results.birthplace',
      birthCountry: 'certification_results.birthCountry',
      certificationCenter: 'certification_results.certificationCenter',
      startedAt: 'certification_results.startedAt',
      deliveredAt: 'certification_results.deliveredAt',
      framework: 'certification_results.framework',
      maxReachableLevel: 'certification_results.maxReachableLevel',
      pixScore: 'certification_results.pixScore',
      reachedMeshIndex: 'certification_results.reachedMeshIndex',
      v3EduExternalJuryResult: 'certification_results.v3EduExternalJuryResult',
      verificationCode: 'certification_results.verificationCode',
      hasAcquiredClea: 'certification_results.hasAcquiredClea',
      cleaBadgeLabel: 'complementary-certification-badges.label',
      cleaBadgeImageUrl: 'complementary-certification-badges.imageUrl',
      cleaBadgeStickerUrl: 'complementary-certification-badges.stickerUrl',
      cleaBadgeCertificateMessage: 'complementary-certification-badges.certificateMessage',
    })
    .join('user_certification_results', 'user_certification_results.certificationResultId', 'certification_results.id')
    .leftJoin(
      'complementary-certification-badges',
      'complementary-certification-badges.id',
      'certification_results.cleaBadgeId',
    )
    .where('user_certification_results.certificationCourseId', certificationCourseId)
    .where('certification_results.status', CERTIFICATION_RESULT_STATUSES.VALIDATED)
    .first<Row | undefined>();

  if (!row) {
    return null;
  }

  const competenceResults = await knexConn<CompetenceResultRow>('certification_competence_results')
    .select('certificationResultId', 'competenceId', 'level')
    .where('certificationResultId', row.id);

  const competenceTree = await competenceTreeRepository.get({ locale });

  return toDomain(row, competenceResults, competenceTree);
}

function toDomain(row: Row, competenceResults: CompetenceResultRow[], competenceTree: CompetenceTree) {
  const competenceCodeById = new Map<string, string>(
    competenceTree.areas.flatMap((area: { competences: { id: string; index: string }[] }) =>
      area.competences.map((competence) => [competence.id, competence.index] as [string, string]),
    ),
  );
  const competenceMarks = competenceResults.map(
    ({ competenceId, level }) =>
      new CompetenceMark({ competenceId, competence_code: competenceCodeById.get(competenceId), level, score: 0 }),
  );
  const resultCompetenceTree = ResultCompetenceTree.generateTreeFromCompetenceMarks({
    competenceTree,
    competenceMarks,
    certificationId: row.certificationCourseId,
    assessmentResultId: row.id,
  });

  if (AlgorithmEngineVersion.isV3(row.algorithmEngineVersion)) {
    return new Certificate({
      id: row.certificationCourseId,
      firstName: row.firstName,
      lastName: row.lastName,
      birthdate: row.birthdate,
      birthplace: row.birthplace,
      birthCountry: row.birthCountry,
      certificationCenter: row.certificationCenter,
      deliveredAt: row.deliveredAt,
      pixScore: row.pixScore,
      reachedMeshIndex: row.reachedMeshIndex,
      eduV3ExternalJuryResult: row.v3EduExternalJuryResult,
      verificationCode: row.verificationCode,
      resultCompetenceTree,
      algorithmEngineVersion: row.algorithmEngineVersion,
      certificationDate: row.startedAt,
      certificationFramework: row.framework,
      acquiredComplementaryCertification: row.hasAcquiredClea
        ? new CertifiedBadge({
            label: row.cleaBadgeLabel,
            imageUrl: row.cleaBadgeImageUrl,
            stickerUrl: row.cleaBadgeStickerUrl,
            isTemporaryBadge: false,
            message: row.cleaBadgeCertificateMessage,
          })
        : null,
    });
  }

  return new CertificationAttestation({
    id: row.certificationCourseId,
    firstName: row.firstName,
    lastName: row.lastName,
    birthdate: row.birthdate,
    birthplace: row.birthplace,
    birthCountry: row.birthCountry,
    isPublished: true,
    userId: row.userId,
    date: row.startedAt,
    deliveredAt: row.deliveredAt,
    certificationCenter: row.certificationCenter,
    pixScore: row.pixScore,
    certifiedBadges: [],
    resultCompetenceTree,
    verificationCode: row.verificationCode,
    maxReachableLevelOnCertificationDate: row.maxReachableLevel,
    version: row.algorithmEngineVersion,
  });
}
