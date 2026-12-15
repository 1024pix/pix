import { z } from 'zod';

import { AlgorithmEngineVersion } from '../../../../shared/domain/models/AlgorithmEngineVersion.js';
import { MAX_LEVEL } from '../../constants.ts';
import { AccessModalitySchema, CertificationResultStatusSchema } from '../../types.ts';

export const BaseSchema = z.strictObject({
  id: z.string().uuid(),
  algorithmEngineVersion: z.enum({
    V1: AlgorithmEngineVersion.V1,
    V2: AlgorithmEngineVersion.V2,
    V3: AlgorithmEngineVersion.V3,
  }),
  firstName: z.string(),
  middleName: z.null(),
  thirdName: z.null(),
  lastName: z.string(),
  externalId: z.string().nullable(),
  nationalStudentId: z.null(),
  birthdate: z.string(),
  birthplace: z.string().nullable(),
  birthPostalCode: z.null(),
  birthINSEECode: z.null(),
  birthCountry: z.string(),
  sex: z.enum(['M', 'F']).nullable(),
  verificationCode: z.string(),
  certificationCenter: z.string(),
  startedAt: z.date(),
  deliveredAt: z.date(),
  status: CertificationResultStatusSchema,
  framework: z.string(),
  franceCompetencesMinScore: z.null(),
  commentByAutoJury: z.null(),
  commentByJury: z.string().nullable(),
  commentForOrganization: z.string().nullable(),
  commentForCandidate: z.string().nullable(),
  accessModality: AccessModalitySchema,
});

export const CompetenceMarkSchema = z.strictObject({
  competenceId: z.string(),
  level: z.number().max(MAX_LEVEL),
});

export const BaseCoreResultsSchema = z.strictObject({
  pixScore: z.number().nullable(),
  competenceMarks: z.array(CompetenceMarkSchema),
  maxReachableLevel: z.number().max(MAX_LEVEL),
});

export const BaseCleaResultsSchema = z.strictObject({
  hasAcquiredClea: z.boolean(),
  cleaBadgeId: z.number(),
});
