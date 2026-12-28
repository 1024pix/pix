import { databaseBuffer } from '../database-buffer.ts';
import { buildCertificationCenter } from './build-certification-center.js';
import { buildUser } from './build-user.js';

type CertificationCenterMembershipRow = {
  id: number;
  userId: number | null;
  updatedByUserId?: number | null;
  certificationCenterId: number | null;
  createdAt: Date;
  updatedAt: Date | null;
  disabledAt?: Date | null;
  isReferer: boolean;
  role: string;
  lastAccessedAt?: Date | null;
};

export function buildCertificationCenterMembership({
  id = databaseBuffer.getNextId(),
  userId = buildUser().id,
  updatedByUserId,
  certificationCenterId = buildCertificationCenter().id,
  createdAt = new Date(),
  updatedAt,
  disabledAt,
  isReferer = false,
  role = 'MEMBER',
  lastAccessedAt,
}: Partial<CertificationCenterMembershipRow> = {}): CertificationCenterMembershipRow {
  const values = {
    id,
    userId,
    updatedByUserId,
    certificationCenterId,
    createdAt,
    updatedAt: updatedAt || disabledAt || createdAt,
    disabledAt,
    isReferer,
    role,
    lastAccessedAt,
  };
  return databaseBuffer.pushInsertable({
    tableName: 'certification-center-memberships',
    values,
  });
}
