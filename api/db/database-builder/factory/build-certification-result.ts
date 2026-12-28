import type { UUID } from 'node:crypto';
import { randomUUID } from 'node:crypto';

import { ACCESS_MODALITIES } from '../../../src/certification/results/domain/constants.ts';
import { AlgorithmEngineVersion } from '../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { databaseBuffer } from '../database-buffer.ts';

type CompetenceMarkRow = {
  competenceId: string;
  level: number;
};

type CertificationResultRow = {
  id: UUID;
  algorithmEngineVersion: number;
  firstName: string;
  middleName: string | null;
  thirdName: string | null;
  lastName: string;
  externalId: string | null;
  nationalStudentId: string | null;
  birthdate: string;
  birthplace: string | null;
  birthPostalCode: string | null;
  birthINSEECode: string | null;
  birthCountry: string | null;
  sex: string | null;
  verificationCode: string;
  certificationCenter: string;
  startedAt: Date;
  deliveredAt: Date | null;
  status: string;
  framework: string;
  franceCompetencesMinScore: number | null;
  commentByAutoJury: string | null;
  commentByJury: string | null;
  commentForCandidate: string | null;
  commentForOrganization: string | null;
  maxReachableLevel: number | null;
  reachedMeshIndex: number | null;
  pixScore: number | null;
  v3EduExternalJuryResult: string | null;
  hasAcquiredClea: boolean | null;
  cleaBadgeId: number | null;
  v2ComplementaryVoletPixBadgeId: number | null;
  v2ComplementaryVoletPixAcquired: boolean | null;
  v2EduVoletExterneBadgeId: number | null;
  v2EduVoletExterneAcquired: boolean | null;
  accessModality: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export function buildCertificationResult({
  id = randomUUID(),
  algorithmEngineVersion = AlgorithmEngineVersion.V3,
  firstName = 'first-name',
  middleName = 'middle-name',
  thirdName = 'third-name',
  lastName = 'last-name',
  externalId = 'externalId',
  nationalStudentId = 'nationalStudentId',
  birthdate = '2001-05-21',
  birthplace = 'Paris',
  birthPostalCode = '66000',
  birthINSEECode = null,
  birthCountry = 'FRANCE',
  sex = 'F',
  verificationCode = 'VERIFCODE',
  certificationCenter = 'Meilleur centre de certif',
  startedAt = new Date('2026-01-01'),
  deliveredAt = new Date('2026-01-03'),
  status = 'cancelled',
  framework = 'CORE',
  franceCompetencesMinScore = 100,
  commentByAutoJury = null,
  commentByJury = null,
  commentForCandidate = null,
  commentForOrganization = null,
  maxReachableLevel = 7,
  reachedMeshIndex = 2,
  pixScore = 186,
  competenceMarks = [{ competenceId: 'competenceABC123', level: 2 }],
  v3EduExternalJuryResult = null,
  hasAcquiredClea = null,
  cleaBadgeId = null,
  v2ComplementaryVoletPixBadgeId = null,
  v2ComplementaryVoletPixAcquired = null,
  v2EduVoletExterneBadgeId = null,
  v2EduVoletExterneAcquired = null,
  accessModality = ACCESS_MODALITIES.CANDIDAT_LIBRE,
  createdAt = new Date('2022-01-01'),
  updatedAt = new Date('2022-02-01'),
}: Partial<CertificationResultRow> & { competenceMarks?: CompetenceMarkRow[] | null } = {}): CertificationResultRow {
  const competences =
    competenceMarks?.map(({ competenceId, level }) => ({
      certificationResultId: id,
      competenceId,
      level,
    })) ?? [];
  const values = {
    id,
    algorithmEngineVersion,
    firstName,
    middleName,
    thirdName,
    lastName,
    externalId,
    nationalStudentId,
    birthdate,
    birthplace,
    birthPostalCode,
    birthINSEECode,
    birthCountry,
    sex,
    verificationCode,
    certificationCenter,
    startedAt,
    deliveredAt,
    status,
    framework,
    franceCompetencesMinScore,
    commentByAutoJury,
    commentByJury,
    commentForCandidate,
    commentForOrganization,
    maxReachableLevel,
    reachedMeshIndex,
    pixScore,
    v3EduExternalJuryResult,
    hasAcquiredClea,
    cleaBadgeId,
    v2ComplementaryVoletPixBadgeId,
    v2ComplementaryVoletPixAcquired,
    v2EduVoletExterneBadgeId,
    v2EduVoletExterneAcquired,
    accessModality,
    createdAt,
    updatedAt,
  };
  databaseBuffer.pushInsertable({
    tableName: 'certification_results',
    values,
  });
  for (const competence of competences) {
    databaseBuffer.pushInsertable({
      tableName: 'certification_competence_results',
      values: competence,
    });
  }
  return values;
}
