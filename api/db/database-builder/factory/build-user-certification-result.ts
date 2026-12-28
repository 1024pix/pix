import type { UUID } from 'node:crypto';

import { databaseBuffer } from '../database-buffer.ts';

type UserCertificationResultRow = {
  certificationResultId: UUID;
  userId: number | null;
  sessionId: number | null;
  certificationCourseId: number | null;
  organizationLearnerId: number | null;
  createdAt: Date;
  updatedAt: Date;
};

export function buildUserCertificationResult({
  certificationResultId,
  userId = null,
  sessionId = null,
  certificationCourseId = null,
  organizationLearnerId = null,
  createdAt = new Date('2022-01-01'),
  updatedAt = new Date('2022-02-01'),
}: Partial<UserCertificationResultRow> &
  Pick<UserCertificationResultRow, 'certificationResultId'>): UserCertificationResultRow {
  const values = {
    certificationResultId,
    userId,
    sessionId,
    certificationCourseId,
    organizationLearnerId,
    createdAt,
    updatedAt,
  };
  return databaseBuffer.pushInsertable({
    tableName: 'user_certification_results',
    values,
  });
}
