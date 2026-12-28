import { databaseBuffer } from '../database-buffer.ts';
import { buildSession } from './build-session.js';
import { buildUser } from './build-user.js';

type InvigilatorAccessRow = {
  id: number;
  userId: number;
  sessionId: number;
  authorizedAt: Date;
};

export function buildInvigilatorAccess({
  id = databaseBuffer.getNextId(),
  userId = buildUser().id,
  sessionId = buildSession().id,
  authorizedAt = new Date('2020-01-01'),
}: Partial<InvigilatorAccessRow> = {}): InvigilatorAccessRow {
  const values = {
    id,
    userId,
    sessionId,
    authorizedAt,
  };
  return databaseBuffer.pushInsertable({
    tableName: 'invigilator_accesses',
    values,
  });
}
