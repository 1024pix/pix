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
  v2ComplementaryVoletPixAcquired: boolean | null;
  voletPixBadgeLabel: string | null;
  voletPixBadgeImageUrl: string | null;
  voletPixBadgeStickerUrl: string | null;
  voletPixBadgeCertificateMessage: string | null;
  voletPixBadgeTemporaryCertificateMessage: string | null;
  voletPixBadgeLevel: number | null;
  voletPixHasExternalJury: boolean | null;
  v2EduVoletExterneBadgeId: number | null;
  v2EduVoletExterneAcquired: boolean | null;
  voletExterneBadgeLabel: string | null;
  voletExterneBadgeImageUrl: string | null;
  voletExterneBadgeStickerUrl: string | null;
  voletExterneBadgeCertificateMessage: string | null;
  voletExterneBadgeLevel: number | null;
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
  const rows = await selectValidatedRows().where(
    'user_certification_results.certificationCourseId',
    certificationCourseId,
  );
  const [certificate] = await toCertificates({ rows, locale });
  return certificate ?? null;
}

export async function findBySessionId({ sessionId, locale }: { sessionId: number; locale: string }) {
  const rows = await selectValidatedRows()
    .where('user_certification_results.sessionId', sessionId)
    .orderBy('user_certification_results.certificationCourseId');
  return toCertificates({ rows, locale });
}

export async function findMostRecentByLearners({ learnerIds, locale }: { learnerIds: number[]; locale: string }) {
  const rows = await selectValidatedRows()
    .whereIn('user_certification_results.organizationLearnerId', learnerIds)
    .distinctOn('user_certification_results.organizationLearnerId')
    .orderBy('user_certification_results.organizationLearnerId')
    .orderBy('certification_results.startedAt', 'desc');
  const sortedRows = rows.toSorted(
    (a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName),
  );
  return toCertificates({ rows: sortedRows, locale });
}

function selectValidatedRows() {
  const knexConn = DomainTransaction.getConnection();

  return knexConn('certification_results')
    .select<Row[]>({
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
      cleaBadgeLabel: 'cleaBadges.label',
      cleaBadgeImageUrl: 'cleaBadges.imageUrl',
      cleaBadgeStickerUrl: 'cleaBadges.stickerUrl',
      cleaBadgeCertificateMessage: 'cleaBadges.certificateMessage',
      v2ComplementaryVoletPixAcquired: 'certification_results.v2ComplementaryVoletPixAcquired',
      voletPixBadgeLabel: 'voletPixBadges.label',
      voletPixBadgeImageUrl: 'voletPixBadges.imageUrl',
      voletPixBadgeStickerUrl: 'voletPixBadges.stickerUrl',
      voletPixBadgeCertificateMessage: 'voletPixBadges.certificateMessage',
      voletPixBadgeTemporaryCertificateMessage: 'voletPixBadges.temporaryCertificateMessage',
      voletPixBadgeLevel: 'voletPixBadges.level',
      voletPixHasExternalJury: 'complementary-certifications.hasExternalJury',
      v2EduVoletExterneBadgeId: 'certification_results.v2EduVoletExterneBadgeId',
      v2EduVoletExterneAcquired: 'certification_results.v2EduVoletExterneAcquired',
      voletExterneBadgeLabel: 'voletExterneBadges.label',
      voletExterneBadgeImageUrl: 'voletExterneBadges.imageUrl',
      voletExterneBadgeStickerUrl: 'voletExterneBadges.stickerUrl',
      voletExterneBadgeCertificateMessage: 'voletExterneBadges.certificateMessage',
      voletExterneBadgeLevel: 'voletExterneBadges.level',
    })
    .join('user_certification_results', 'user_certification_results.certificationResultId', 'certification_results.id')
    .leftJoin(
      { cleaBadges: 'complementary-certification-badges' },
      'cleaBadges.id',
      'certification_results.cleaBadgeId',
    )
    .leftJoin(
      { voletPixBadges: 'complementary-certification-badges' },
      'voletPixBadges.id',
      'certification_results.v2ComplementaryVoletPixBadgeId',
    )
    .leftJoin(
      'complementary-certifications',
      'complementary-certifications.id',
      'voletPixBadges.complementaryCertificationId',
    )
    .leftJoin(
      { voletExterneBadges: 'complementary-certification-badges' },
      'voletExterneBadges.id',
      'certification_results.v2EduVoletExterneBadgeId',
    )
    .where('certification_results.status', CERTIFICATION_RESULT_STATUSES.VALIDATED);
}

async function toCertificates({ rows, locale }: { rows: Row[]; locale: string }) {
  if (rows.length === 0) {
    return [];
  }

  const knexConn = DomainTransaction.getConnection();
  const competenceResults = await knexConn<CompetenceResultRow>('certification_competence_results')
    .select('certificationResultId', 'competenceId', 'level')
    .whereIn(
      'certificationResultId',
      rows.map(({ id }) => id),
    );
  const competenceResultsByCertificationResultId = Map.groupBy(
    competenceResults,
    ({ certificationResultId }) => certificationResultId,
  );

  const competenceTree = await competenceTreeRepository.get({ locale });

  return rows.map((row) => toDomain(row, competenceResultsByCertificationResultId.get(row.id) ?? [], competenceTree));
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

  const cleaBadge = row.hasAcquiredClea
    ? new CertifiedBadge({
        label: row.cleaBadgeLabel,
        imageUrl: row.cleaBadgeImageUrl,
        stickerUrl: row.cleaBadgeStickerUrl,
        isTemporaryBadge: false,
        message: row.cleaBadgeCertificateMessage,
      })
    : null;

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
      acquiredComplementaryCertification: cleaBadge,
    });
  }

  const voletPixBadge = toV2ComplementaryBadge(row);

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
    certifiedBadges: [cleaBadge, voletPixBadge].filter(Boolean),
    resultCompetenceTree,
    verificationCode: row.verificationCode,
    maxReachableLevelOnCertificationDate: row.maxReachableLevel,
    version: row.algorithmEngineVersion,
  });
}

function toV2ComplementaryBadge(row: Row) {
  if (row.voletPixHasExternalJury) {
    return CertifiedBadge.fromV2EduVolets({
      voletPix: {
        acquired: row.v2ComplementaryVoletPixAcquired,
        level: row.voletPixBadgeLevel,
        label: row.voletPixBadgeLabel,
        imageUrl: row.voletPixBadgeImageUrl,
        stickerUrl: row.voletPixBadgeStickerUrl,
        certificateMessage: row.voletPixBadgeCertificateMessage,
        temporaryCertificateMessage: row.voletPixBadgeTemporaryCertificateMessage,
      },
      voletExterne:
        row.v2EduVoletExterneBadgeId === null
          ? null
          : {
              acquired: row.v2EduVoletExterneAcquired,
              level: row.voletExterneBadgeLevel,
              label: row.voletExterneBadgeLabel,
              imageUrl: row.voletExterneBadgeImageUrl,
              stickerUrl: row.voletExterneBadgeStickerUrl,
              certificateMessage: row.voletExterneBadgeCertificateMessage,
            },
    });
  }

  if (!row.v2ComplementaryVoletPixAcquired) {
    return null;
  }

  return new CertifiedBadge({
    label: row.voletPixBadgeLabel,
    imageUrl: row.voletPixBadgeImageUrl,
    stickerUrl: row.voletPixBadgeStickerUrl,
    isTemporaryBadge: false,
    message: row.voletPixBadgeCertificateMessage,
  });
}
