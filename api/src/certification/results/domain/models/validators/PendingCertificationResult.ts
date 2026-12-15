import { z } from 'zod';

import { AlgorithmEngineVersion } from '../../../../shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../shared/domain/models/Frameworks.js';
import { PENDING_CERTIFICATION_RESULT_STATUS } from '../../constants.ts';
import { AccessModalitySchema } from '../../types.ts';

export const PendingCertificationResultSchema = z.strictObject({
  id: z.string().uuid(),
  algorithmEngineVersion: z.enum({
    V2: AlgorithmEngineVersion.V2,
    V3: AlgorithmEngineVersion.V3,
  }),
  firstName: z.string().nullable(),
  middleName: z.string().nullable(),
  thirdName: z.string().nullable(),
  lastName: z.string().nullable(),
  externalId: z.string().nullable(),
  nationalStudentId: z.string().nullable(),
  birthdate: z.string().nullable(),
  birthplace: z.string().nullable(),
  birthPostalCode: z.string().nullable(),
  birthINSEECode: z.string().nullable(),
  birthCountry: z.string().nullable(),
  sex: z.enum(['M', 'F']).nullable(),
  verificationCode: z.string(),
  certificationCenter: z.string(),
  startedAt: z.date(),
  status: z.literal(PENDING_CERTIFICATION_RESULT_STATUS),
  framework: z.enum(Object.values(Frameworks)),
  accessModality: AccessModalitySchema,
});
