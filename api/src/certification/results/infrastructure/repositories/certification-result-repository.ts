import type { UUID } from 'node:crypto';

import type { Knex } from 'knex';

import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import type { Framework } from '../../../shared/domain/types.ts';
import { CERTIFICATION_RESULT_STATUSES } from '../../domain/constants.ts';
import type { Results } from '../../domain/models/CertificationResult.schema.ts';
import { CertificationResult, type UserCertificationResult } from '../../domain/models/CertificationResult.ts';
import type { PendingCertificationResult } from '../../domain/models/PendingCertificationResult.ts';
import type { AccessModality, CertificationResultIdentity, CertificationResultStatus } from '../../domain/types.ts';

// Each Results variant only has its own fields, so TS refuses e.g. `results.pixScore`
// on the union. The table stores them all flat: missing fields are left out (NULL).
type ResultsColumns = {
  pixScore?: number | null;
  maxReachableLevel?: number;
  reachedMeshIndex?: number | null;
  v3EduExternalJuryResult?: string | null;
  hasAcquiredClea?: boolean;
  cleaBadgeId?: number;
  v2ComplementaryVoletPixBadgeId?: number;
  v2ComplementaryVoletPixAcquired?: boolean;
  v2EduVoletExterneBadgeId?: number | null;
  v2EduVoletExterneAcquired?: boolean | null;
};

type CertificationResultRow = ResultsColumns & {
  id: UUID;
  algorithmEngineVersion: number;
  firstName: string | null;
  middleName: string | null;
  thirdName: string | null;
  lastName: string | null;
  externalId: string | null;
  nationalStudentId: string | null;
  birthdate: string | null;
  birthplace: string | null;
  birthPostalCode: string | null;
  birthINSEECode: string | null;
  birthCountry: string | null;
  sex: string | null;
  verificationCode: string;
  certificationCenter: string;
  startedAt: Date;
  deliveredAt: Date;
  status: CertificationResultStatus;
  framework: Framework;
  franceCompetencesMinScore: number | null;
  commentByAutoJury: string | null;
  commentByJury: string | null;
  commentForOrganization: string | null;
  commentForCandidate: string | null;
  accessModality: AccessModality | null;
};

type CompetenceMarkRow = { competenceId: string; level: number };

type SaveParams = {
  certificationResults: CertificationResult[];
  userCertificationResults: UserCertificationResult[];
};

export async function save({ certificationResults, userCertificationResults }: SaveParams): Promise<void> {
  const knexConn = DomainTransaction.getConnection();
  const { certificationResultsData, certificationCompetenceResultsData, userCertificationResultsData } = toDB({
    certificationResults,
    userCertificationResults,
  });
  if (certificationResultsData.length > 0) {
    await upsertInBatch(knexConn, 'certification_results', 'id', certificationResultsData);
    await knexConn('certification_competence_results')
      .whereIn(
        'certificationResultId',
        certificationResultsData.map(({ id }) => id),
      )
      .delete();
  }
  if (certificationCompetenceResultsData.length > 0) {
    await insertInBatch(knexConn, 'certification_competence_results', certificationCompetenceResultsData);
  }
  if (userCertificationResultsData.length > 0) {
    await upsertInBatch(knexConn, 'user_certification_results', 'certificationResultId', userCertificationResultsData);
  }
}

export async function savePending({
  pendingCertificationResults,
  userCertificationResults,
}: {
  pendingCertificationResults: PendingCertificationResult[];
  userCertificationResults: UserCertificationResult[];
}): Promise<void> {
  const knexConn = DomainTransaction.getConnection();
  const pendingCertificationResultsData = pendingCertificationResults.map((pendingCertificationResult) => ({
    id: pendingCertificationResult.id,
    algorithmEngineVersion: pendingCertificationResult.algorithmEngineVersion,
    firstName: pendingCertificationResult.firstName,
    middleName: pendingCertificationResult.middleName,
    thirdName: pendingCertificationResult.thirdName,
    lastName: pendingCertificationResult.lastName,
    externalId: pendingCertificationResult.externalId,
    nationalStudentId: pendingCertificationResult.nationalStudentId,
    birthdate: pendingCertificationResult.birthdate,
    birthplace: pendingCertificationResult.birthplace,
    birthPostalCode: pendingCertificationResult.birthPostalCode,
    birthINSEECode: pendingCertificationResult.birthINSEECode,
    birthCountry: pendingCertificationResult.birthCountry,
    sex: pendingCertificationResult.sex,
    verificationCode: pendingCertificationResult.verificationCode,
    certificationCenter: pendingCertificationResult.certificationCenter,
    startedAt: pendingCertificationResult.startedAt,
    status: pendingCertificationResult.status,
    framework: pendingCertificationResult.framework,
    accessModality: pendingCertificationResult.accessModality,
    deliveredAt: null,
    franceCompetencesMinScore: null,
    commentByAutoJury: null,
    commentByJury: null,
    commentForCandidate: null,
    commentForOrganization: null,
    maxReachableLevel: null,
    reachedMeshIndex: null,
    pixScore: null,
    v3EduExternalJuryResult: null,
    hasAcquiredClea: null,
    cleaBadgeId: null,
    v2ComplementaryVoletPixBadgeId: null,
    v2ComplementaryVoletPixAcquired: null,
    v2EduVoletExterneBadgeId: null,
    v2EduVoletExterneAcquired: null,
  }));
  const userCertificationResultsData = toUserCertificationResultRows(userCertificationResults);
  if (pendingCertificationResultsData.length > 0) {
    await upsertInBatch(knexConn, 'certification_results', 'id', pendingCertificationResultsData);
    await knexConn('certification_competence_results')
      .whereIn(
        'certificationResultId',
        pendingCertificationResultsData.map(({ id }) => id),
      )
      .delete();
  }
  if (userCertificationResultsData.length > 0) {
    await upsertInBatch(knexConn, 'user_certification_results', 'certificationResultId', userCertificationResultsData);
  }
}

export async function deleteBySession(sessionId: number): Promise<void> {
  const knexConn = DomainTransaction.getConnection();
  const deletedUserCertificationResults: Array<{ certificationResultId: string }> = await knexConn(
    'user_certification_results',
  )
    .where({ sessionId })
    .delete()
    .returning('certificationResultId');
  if (deletedUserCertificationResults.length === 0) {
    return;
  }
  const certificationResultIds = deletedUserCertificationResults.map(
    ({ certificationResultId }) => certificationResultId,
  );
  await knexConn('certification_competence_results').whereIn('certificationResultId', certificationResultIds).delete();
  await knexConn('certification_results').whereIn('id', certificationResultIds).delete();
}

export async function findPublishedBySessionId(sessionId: number): Promise<CertificationResult[]> {
  const knexConn = DomainTransaction.getConnection();

  const certificationResultDTOs = await knexConn('certification_results')
    .select<CertificationResultRow[]>('certification_results.*')
    .join('user_certification_results', 'user_certification_results.certificationResultId', 'certification_results.id')
    .where('user_certification_results.sessionId', sessionId)
    .whereIn('certification_results.status', Object.values(CERTIFICATION_RESULT_STATUSES))
    .orderBy('certification_results.id');

  if (certificationResultDTOs.length === 0) return [];

  const competenceMarks = await knexConn<CompetenceMarkRow & { certificationResultId: UUID }>(
    'certification_competence_results',
  )
    .select('certificationResultId', 'competenceId', 'level')
    .whereIn(
      'certificationResultId',
      certificationResultDTOs.map(({ id }) => id),
    )
    .orderBy('competenceId');

  const competenceMarksByCertificationResultId = Map.groupBy(
    competenceMarks,
    ({ certificationResultId }) => certificationResultId,
  );

  return certificationResultDTOs.map((certificationResultDTO) =>
    toDomain({
      certificationResultDTO,
      competenceMarks: (competenceMarksByCertificationResultId.get(certificationResultDTO.id) ?? []).map(
        ({ competenceId, level }) => ({ competenceId, level }),
      ),
    }),
  );
}

export async function hasSomeCleaAcquiredBySessionId(sessionId: number): Promise<boolean> {
  const knexConn = DomainTransaction.getConnection();
  const certificationResult = await knexConn('certification_results')
    .select('certification_results.id')
    .join('user_certification_results', 'user_certification_results.certificationResultId', 'certification_results.id')
    .where('user_certification_results.sessionId', sessionId)
    .where('certification_results.hasAcquiredClea', true)
    .first<{ id: string } | undefined>();
  return Boolean(certificationResult);
}

export async function getByCertificationCourseId(certificationCourseId: number): Promise<CertificationResult | null> {
  const knexConn = DomainTransaction.getConnection();

  const certificationResultDTO = await knexConn('certification_results')
    .select('certification_results.*')
    .join('user_certification_results', 'user_certification_results.certificationResultId', 'certification_results.id')
    .where('user_certification_results.certificationCourseId', certificationCourseId)
    .whereIn('certification_results.status', Object.values(CERTIFICATION_RESULT_STATUSES))
    .first<CertificationResultRow | undefined>();

  if (!certificationResultDTO) return null;

  const competenceMarks = await knexConn<CompetenceMarkRow & { certificationResultId: UUID }>(
    'certification_competence_results',
  )
    .select('competenceId', 'level')
    .where({ certificationResultId: certificationResultDTO.id })
    .orderBy('competenceId');

  return toDomain({ certificationResultDTO, competenceMarks });
}

export async function updateEduV3ExternalJuryResult({
  certificationResultId,
  newExternalJuryResult,
}: {
  certificationResultId: UUID;
  newExternalJuryResult: string | null;
}): Promise<void> {
  const knexConn = DomainTransaction.getConnection();

  await knexConn('certification_results')
    .where('certification_results.id', certificationResultId)
    .update({ v3EduExternalJuryResult: newExternalJuryResult, updatedAt: knexConn.fn.now() });
}

export async function updateEduV2ExternalJuryResult({
  certificationResultId,
  v2EduVoletExterneBadgeId,
  v2EduVoletExterneAcquired,
}: {
  certificationResultId: UUID;
  v2EduVoletExterneBadgeId: number | null;
  v2EduVoletExterneAcquired: boolean | null;
}): Promise<void> {
  const knexConn = DomainTransaction.getConnection();

  await knexConn('certification_results')
    .where('certification_results.id', certificationResultId)
    .update({ v2EduVoletExterneBadgeId, v2EduVoletExterneAcquired, updatedAt: knexConn.fn.now() });
}

export async function updateCommentByJuryByCertificationCourseId({
  certificationCourseId,
  commentByJury,
}: {
  certificationCourseId: number;
  commentByJury: string | null;
}): Promise<void> {
  const knexConn = DomainTransaction.getConnection();

  await knexConn('certification_results')
    .whereIn(
      'certification_results.id',
      knexConn('user_certification_results').select('certificationResultId').where({ certificationCourseId }),
    )
    .update({ commentByJury, updatedAt: knexConn.fn.now() });
}

export async function updateIdentityByCertificationCourseId({
  certificationCourseId,
  identity,
}: {
  certificationCourseId: number;
  identity: CertificationResultIdentity;
}): Promise<void> {
  const knexConn = DomainTransaction.getConnection();

  await knexConn('certification_results')
    .whereIn(
      'certification_results.id',
      knexConn('user_certification_results').select('certificationResultId').where({ certificationCourseId }),
    )
    .update({
      firstName: identity.firstName,
      lastName: identity.lastName,
      birthdate: identity.birthdate,
      sex: identity.sex,
      birthplace: identity.birthplace,
      birthCountry: identity.birthCountry,
      birthPostalCode: identity.birthPostalCode,
      birthINSEECode: identity.birthINSEECode,
      updatedAt: knexConn.fn.now(),
    });
}

export async function detachUser(userId: number): Promise<void> {
  const knexConn = DomainTransaction.getConnection();
  await knexConn('user_certification_results').where({ userId }).update({ userId: null, updatedAt: knexConn.fn.now() });
}

export async function detachOrganizationLearners(organizationLearnerIds: number[]): Promise<void> {
  const knexConn = DomainTransaction.getConnection();
  await knexConn('user_certification_results')
    .whereIn('organizationLearnerId', organizationLearnerIds)
    .update({ organizationLearnerId: null, updatedAt: knexConn.fn.now() });
}

function toDB({ certificationResults, userCertificationResults }: SaveParams) {
  const certificationResultsData = certificationResults.map((certificationResult) => {
    const results: ResultsColumns = certificationResult.results;
    return {
      id: certificationResult.id,
      algorithmEngineVersion: certificationResult.algorithmEngineVersion,
      firstName: certificationResult.firstName,
      middleName: certificationResult.middleName,
      thirdName: certificationResult.thirdName,
      lastName: certificationResult.lastName,
      externalId: certificationResult.externalId,
      nationalStudentId: certificationResult.nationalStudentId,
      birthdate: certificationResult.birthdate,
      birthplace: certificationResult.birthplace,
      birthPostalCode: certificationResult.birthPostalCode,
      birthINSEECode: certificationResult.birthINSEECode,
      birthCountry: certificationResult.birthCountry,
      sex: certificationResult.sex,
      verificationCode: certificationResult.verificationCode,
      certificationCenter: certificationResult.certificationCenter,
      startedAt: certificationResult.startedAt,
      deliveredAt: certificationResult.deliveredAt,
      status: certificationResult.status,
      framework: certificationResult.framework,
      franceCompetencesMinScore: certificationResult.franceCompetencesMinScore,
      commentByAutoJury: certificationResult.commentByAutoJury,
      commentByJury: certificationResult.commentByJury,
      commentForOrganization: certificationResult.commentForOrganization,
      commentForCandidate: certificationResult.commentForCandidate,
      accessModality: certificationResult.accessModality,
      maxReachableLevel: results.maxReachableLevel ?? null,
      reachedMeshIndex: results.reachedMeshIndex ?? null,
      pixScore: results.pixScore ?? null,
      v3EduExternalJuryResult: results.v3EduExternalJuryResult ?? null,
      hasAcquiredClea: results.hasAcquiredClea ?? null,
      cleaBadgeId: results.cleaBadgeId ?? null,
      v2ComplementaryVoletPixBadgeId: results.v2ComplementaryVoletPixBadgeId ?? null,
      v2ComplementaryVoletPixAcquired: results.v2ComplementaryVoletPixAcquired ?? null,
      v2EduVoletExterneBadgeId: results.v2EduVoletExterneBadgeId ?? null,
      v2EduVoletExterneAcquired: results.v2EduVoletExterneAcquired ?? null,
    };
  });

  const certificationCompetenceResultsData = certificationResults.flatMap((certificationResult) =>
    certificationResult.competenceResults.map((competenceResult) => ({
      certificationResultId: certificationResult.id,
      competenceId: competenceResult.competenceId,
      level: competenceResult.level,
    })),
  );

  return {
    certificationResultsData,
    userCertificationResultsData: toUserCertificationResultRows(userCertificationResults),
    certificationCompetenceResultsData,
  };
}

function toUserCertificationResultRows(userCertificationResults: UserCertificationResult[]) {
  return userCertificationResults.map((userCertificationResult) => ({
    certificationResultId: userCertificationResult.certificationResultId,
    userId: userCertificationResult.userId,
    sessionId: userCertificationResult.sessionId,
    certificationCourseId: userCertificationResult.certificationCourseId,
    organizationLearnerId: userCertificationResult.organizationLearnerId,
  }));
}

function toDomain({
  certificationResultDTO,
  competenceMarks,
}: {
  certificationResultDTO: CertificationResultRow;
  competenceMarks: CompetenceMarkRow[];
}): CertificationResult {
  return new CertificationResult({
    id: certificationResultDTO.id,
    algorithmEngineVersion: certificationResultDTO.algorithmEngineVersion,
    firstName: certificationResultDTO.firstName,
    middleName: certificationResultDTO.middleName,
    thirdName: certificationResultDTO.thirdName,
    lastName: certificationResultDTO.lastName,
    externalId: certificationResultDTO.externalId,
    nationalStudentId: certificationResultDTO.nationalStudentId,
    birthdate: certificationResultDTO.birthdate,
    birthplace: certificationResultDTO.birthplace,
    birthPostalCode: certificationResultDTO.birthPostalCode,
    birthINSEECode: certificationResultDTO.birthINSEECode,
    birthCountry: certificationResultDTO.birthCountry,
    sex: certificationResultDTO.sex,
    verificationCode: certificationResultDTO.verificationCode,
    certificationCenter: certificationResultDTO.certificationCenter,
    startedAt: certificationResultDTO.startedAt,
    deliveredAt: certificationResultDTO.deliveredAt,
    status: certificationResultDTO.status,
    framework: certificationResultDTO.framework,
    franceCompetencesMinScore: certificationResultDTO.franceCompetencesMinScore,
    commentByAutoJury: certificationResultDTO.commentByAutoJury,
    commentByJury: certificationResultDTO.commentByJury,
    commentForOrganization: certificationResultDTO.commentForOrganization,
    commentForCandidate: certificationResultDTO.commentForCandidate,
    accessModality: certificationResultDTO.accessModality,
    // The flat row can't tell TS which Results variant it holds: all columns are passed as is.
    results: {
      maxReachableLevel: certificationResultDTO.maxReachableLevel,
      reachedMeshIndex: certificationResultDTO.reachedMeshIndex,
      pixScore: certificationResultDTO.pixScore,
      competenceMarks,
      v3EduExternalJuryResult: certificationResultDTO.v3EduExternalJuryResult,
      hasAcquiredClea: certificationResultDTO.hasAcquiredClea,
      cleaBadgeId: certificationResultDTO.cleaBadgeId,
      v2ComplementaryVoletPixBadgeId: certificationResultDTO.v2ComplementaryVoletPixBadgeId,
      v2ComplementaryVoletPixAcquired: certificationResultDTO.v2ComplementaryVoletPixAcquired,
      v2EduVoletExterneBadgeId: certificationResultDTO.v2EduVoletExterneBadgeId,
      v2EduVoletExterneAcquired: certificationResultDTO.v2EduVoletExterneAcquired,
    } as Results,
  });
}

const UPSERT_CHUNK_SIZE = 1000;

async function upsertInBatch(knexConn: Knex, tableName: string, conflictColumn: string, rows: readonly object[]) {
  for (let start = 0; start < rows.length; start += UPSERT_CHUNK_SIZE) {
    const chunk = rows.slice(start, start + UPSERT_CHUNK_SIZE).map((row) => ({ ...row, updatedAt: knexConn.fn.now() }));
    await knexConn(tableName).insert(chunk).onConflict(conflictColumn).merge();
  }
}

async function insertInBatch(knexConn: Knex, tableName: string, rows: readonly object[]) {
  const query = knexConn.batchInsert(tableName, rows);
  if (knexConn.isTransaction) {
    await query.transacting(knexConn as Knex.Transaction);
  } else {
    await query;
  }
}
