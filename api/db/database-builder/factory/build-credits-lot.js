import dayjs from 'dayjs';

import { databaseBuffer } from '../database-buffer.ts';
import { buildStructure } from './build-structure.js';
import { buildUser } from './build-user.js';

const buildCreditsLot = function buildCreditsLot({
  id = databaseBuffer.getNextId(),
  structureId,
  count = 10,
  activationDate = dayjs().subtract(1, 'month').toDate(),
  expirationDate = dayjs().add(1, 'year').toDate(),
  reference = 'CONV-0001',
  createdBy,
  createdAt = dayjs().subtract(2, 'month').toDate(),
} = {}) {
  structureId = structureId || buildStructure().id;
  createdBy = createdBy || buildUser.withRole({ firstName: 'Anne', lastName: 'Garbure' }).id;

  const values = {
    id,
    structure_id: structureId,
    count,
    activation_date: activationDate,
    expiration_date: expirationDate,
    reference,
    created_by: createdBy,
    created_at: createdAt,
  };

  return databaseBuffer.pushInsertable({
    tableName: 'credits_lots',
    values,
  });
};

export { buildCreditsLot };
